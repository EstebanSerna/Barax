const express = require('express');
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { db, crearCompra, numerosDe, UPLOADS_DIR } = require('./src/db');

const CONFIG_PATH = path.join(__dirname, 'config', 'rifa.json');
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const TOTAL = config.boletas.total;
const PRECIO = config.boletas.precio;
const MAX_COMPRA = config.boletas.maximoPorCompra;

const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
if (!ADMIN_PASSWORD) {
  console.warn('⚠  ADMIN_PASSWORD no está definido: el panel /admin queda bloqueado.');
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
  });
  next();
});
app.use(express.json({ limit: '20kb' }));

// ───────── utilidades ─────────
const limpiar = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const soloDigitos = v => String(v ?? '').replace(/\D/g, '');

/** "María Fernanda López" → "María Fernanda L." */
function nombrePublico(nombre) {
  const partes = nombre.split(' ').filter(Boolean);
  if (partes.length <= 1) return partes[0] || 'Alguien';
  const ultimos = partes.length >= 3 ? partes.slice(0, 2) : partes.slice(0, 1);
  return `${ultimos.join(' ')} ${partes[partes.length - 1][0].toUpperCase()}.`;
}

// Límite sencillo por IP, en memoria (suficiente para un solo servicio).
function limitador(maximo, ventanaMs) {
  const hits = new Map();
  return (req, res, next) => {
    const ahora = Date.now();
    const lista = (hits.get(req.ip) || []).filter(t => ahora - t < ventanaMs);
    if (lista.length >= maximo) {
      return res.status(429).json({ error: 'Vas muy rápido. Respira un momento y vuelve a intentarlo.' });
    }
    lista.push(ahora);
    hits.set(req.ip, lista);
    next();
  };
}

function soloAdmin(req, res, next) {
  const [tipo, valor] = (req.headers.authorization || '').split(' ');
  if (ADMIN_PASSWORD && tipo === 'Basic' && valor) {
    const [u, ...p] = Buffer.from(valor, 'base64').toString().split(':');
    const a = Buffer.from(`${u}:${p.join(':')}`);
    const b = Buffer.from(`${ADMIN_USER}:${ADMIN_PASSWORD}`);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
  }
  res.set('WWW-Authenticate', 'Basic realm="Barax admin", charset="UTF-8"');
  res.status(401).send('Acceso restringido');
}

// ───────── subida de comprobantes ─────────
const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'application/pdf': '.pdf' };
const subida = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${TIPOS[file.mimetype]}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => cb(null, Boolean(TIPOS[file.mimetype])),
});

// ───────── estadísticas (con caché corta) ─────────
let cacheStats = null;
let cacheStatsT = 0;
function stats() {
  if (cacheStats && Date.now() - cacheStatsT < 5000) return cacheStats;
  const filas = db.prepare(`
    SELECT b.numero, c.estado FROM boletas b JOIN compras c ON c.id = b.compra_id
  `).all();
  const mapa = new Array(TOTAL).fill('0');
  let aprobadas = 0, pendientes = 0;
  for (const f of filas) {
    if (f.estado === 'aprobada') { mapa[f.numero] = '2'; aprobadas++; }
    else if (f.estado === 'pendiente') { mapa[f.numero] = '1'; pendientes++; }
  }
  const personas = db.prepare(`SELECT COUNT(DISTINCT documento) n FROM compras WHERE estado = 'aprobada'`).get().n;
  cacheStats = {
    total: TOTAL,
    precio: PRECIO,
    meta: TOTAL * PRECIO,
    aprobadas,
    pendientes,
    disponibles: TOTAL - aprobadas - pendientes,
    recaudado: aprobadas * PRECIO,
    personas,
    mapa: mapa.join(''),
  };
  cacheStatsT = Date.now();
  return cacheStats;
}
const invalidar = () => { cacheStats = null; };

// ───────── API pública ─────────
app.get('/api/config', (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(config);
});

app.get('/api/stats', (req, res) => {
  res.set('Cache-Control', 'public, max-age=5');
  res.json(stats());
});

app.get('/api/muro', (req, res) => {
  const apoyos = db.prepare(`
    SELECT nombre, ciudad, mensaje, cantidad, revisado FROM compras
    WHERE estado = 'aprobada' AND publico = 1
    ORDER BY revisado DESC LIMIT 80
  `).all().map(r => ({
    nombre: nombrePublico(r.nombre),
    ciudad: r.ciudad || '',
    mensaje: r.mensaje || '',
    cantidad: r.cantidad,
  }));

  const contagios = db.prepare(`
    SELECT o.nombre, o.publico, SUM(c.cantidad) AS boletas, COUNT(*) AS personas
    FROM compras c JOIN compras o ON o.ref_propio = c.ref_origen
    WHERE c.estado = 'aprobada' AND o.estado = 'aprobada'
    GROUP BY c.ref_origen ORDER BY boletas DESC, personas DESC LIMIT 10
  `).all().map(r => ({
    nombre: r.publico ? nombrePublico(r.nombre) : 'Alguien en silencio',
    boletas: r.boletas,
    personas: r.personas,
  }));

  res.set('Cache-Control', 'public, max-age=15');
  res.json({ apoyos, contagios });
});

app.post('/api/participar', limitador(6, 10 * 60 * 1000), (req, res, next) => {
  subida.single('comprobante')(req, res, err => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'El comprobante pesa más de 8 MB. Prueba con una captura de pantalla.' : 'No pudimos recibir el comprobante.';
      return res.status(400).json({ error: msg });
    }
    next();
  });
}, (req, res) => {
  const borrarArchivo = () => req.file && fs.unlink(req.file.path, () => {});
  try {
    const b = req.body || {};
    const datos = {
      nombre: limpiar(b.nombre, 80),
      documento: soloDigitos(b.documento).slice(0, 15),
      telefono: soloDigitos(b.telefono).slice(-10),
      email: limpiar(b.email, 120).toLowerCase(),
      ciudad: limpiar(b.ciudad, 60),
      mensaje: limpiar(b.mensaje, 160),
      cantidad: parseInt(b.cantidad, 10),
      publico: b.publico === 'true' || b.publico === 'on',
      refOrigen: limpiar(b.ref, 6).toUpperCase() || null,
    };

    const errores = [];
    if (datos.nombre.split(' ').length < 2) errores.push('Escribe tu nombre y apellido.');
    if (datos.documento.length < 5) errores.push('Revisa tu número de documento.');
    if (!/^3\d{9}$/.test(datos.telefono)) errores.push('Escribe un celular colombiano de 10 dígitos.');
    if (datos.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datos.email)) errores.push('Revisa tu correo.');
    if (!Number.isInteger(datos.cantidad) || datos.cantidad < 1 || datos.cantidad > MAX_COMPRA) errores.push(`Puedes tomar entre 1 y ${MAX_COMPRA} boletas.`);
    if (b.acepta !== 'true' && b.acepta !== 'on') errores.push('Necesitamos tu autorización para tratar tus datos.');
    if (!req.file) errores.push('Sube el comprobante de pago (imagen o PDF).');
    if (errores.length) { borrarArchivo(); return res.status(400).json({ error: errores.join(' ') }); }

    if (datos.refOrigen && !db.prepare('SELECT 1 FROM compras WHERE ref_propio = ?').get(datos.refOrigen)) {
      datos.refOrigen = null;
    }
    datos.total = datos.cantidad * PRECIO;
    datos.comprobante = path.basename(req.file.path);

    const r = crearCompra(datos, TOTAL);
    invalidar();
    res.status(201).json({
      codigo: r.codigo,
      ref: r.refPropio,
      numeros: r.numeros,
      nombre: datos.nombre.split(' ')[0],
      total: datos.total,
    });
  } catch (e) {
    borrarArchivo();
    console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Algo falló de nuestro lado. Inténtalo de nuevo en un momento.' });
  }
});

function vistaCompra(c) {
  return {
    codigo: c.codigo,
    nombre: c.nombre.split(' ')[0],
    cantidad: c.cantidad,
    total: c.total,
    estado: c.estado,
    ref: c.ref_propio,
    numeros: numerosDe(c.id),
    creado: c.creado,
  };
}

app.get('/api/boleta/:codigo', limitador(30, 60 * 1000), (req, res) => {
  const c = db.prepare('SELECT * FROM compras WHERE codigo = ?').get(limpiar(req.params.codigo, 12).toUpperCase());
  if (!c) return res.status(404).json({ error: 'No encontramos ese código.' });
  res.json(vistaCompra(c));
});

app.post('/api/consulta', limitador(10, 60 * 1000), (req, res) => {
  const documento = soloDigitos(req.body?.documento);
  const telefono = soloDigitos(req.body?.telefono).slice(-10);
  if (!documento || !telefono) return res.status(400).json({ error: 'Escribe tu documento y tu celular.' });
  const compras = db.prepare('SELECT * FROM compras WHERE documento = ? AND telefono = ? ORDER BY id DESC').all(documento, telefono);
  if (!compras.length) return res.status(404).json({ error: 'No encontramos boletas con esos datos.' });
  res.json(compras.map(vistaCompra));
});

// Enlace corto para compartir: /r/ABC123 → /?ref=ABC123
app.get('/r/:ref', (req, res) => res.redirect(302, `/?ref=${encodeURIComponent(limpiar(req.params.ref, 6).toUpperCase())}#participa`));

// ───────── administración ─────────
app.get('/admin', soloAdmin, (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin.html')));
app.use('/api/admin', soloAdmin);

app.get('/api/admin/compras', (req, res) => {
  const estado = ['pendiente', 'aprobada', 'rechazada'].includes(req.query.estado) ? req.query.estado : null;
  const q = limpiar(req.query.q, 60);
  let sql = 'SELECT * FROM compras WHERE 1=1';
  const params = [];
  if (estado) { sql += ' AND estado = ?'; params.push(estado); }
  if (q) { sql += ' AND (nombre LIKE ? OR documento LIKE ? OR telefono LIKE ? OR codigo LIKE ?)'; params.push(...Array(4).fill(`%${q}%`)); }
  sql += ' ORDER BY id DESC LIMIT 500';
  const filas = db.prepare(sql).all(...params).map(c => ({ ...c, numeros: numerosDe(c.id) }));
  res.json({ compras: filas, stats: stats() });
});

app.get('/api/admin/comprobante/:id', (req, res) => {
  const c = db.prepare('SELECT comprobante FROM compras WHERE id = ?').get(Number(req.params.id));
  if (!c) return res.status(404).end();
  res.sendFile(path.join(UPLOADS_DIR, path.basename(c.comprobante)));
});

app.post('/api/admin/compras/:id/:accion', (req, res) => {
  const c = db.prepare('SELECT * FROM compras WHERE id = ?').get(Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'No existe' });
  const nota = limpiar(req.body?.nota, 200) || null;
  if (req.params.accion === 'aprobar') {
    if (c.estado === 'rechazada') return res.status(409).json({ error: 'Esta compra fue rechazada y sus números se liberaron. Pide a la persona registrarse de nuevo.' });
    if (c.estado === 'aprobada') return res.json({ ok: true });
    db.prepare(`UPDATE compras SET estado = 'aprobada', nota_admin = ?, revisado = datetime('now') WHERE id = ?`).run(nota, c.id);
  } else if (req.params.accion === 'rechazar') {
    db.exec('BEGIN');
    db.prepare(`UPDATE compras SET estado = 'rechazada', nota_admin = ?, revisado = datetime('now') WHERE id = ?`).run(nota, c.id);
    db.prepare('DELETE FROM boletas WHERE compra_id = ?').run(c.id);
    db.exec('COMMIT');
  } else {
    return res.status(400).json({ error: 'Acción no válida' });
  }
  invalidar();
  res.json({ ok: true });
});

app.get('/api/admin/exportar.csv', (req, res) => {
  const filas = db.prepare('SELECT * FROM compras ORDER BY id').all();
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cab = ['id', 'codigo', 'estado', 'nombre', 'documento', 'telefono', 'email', 'ciudad', 'cantidad', 'total', 'numeros', 'ref_propio', 'ref_origen', 'mensaje', 'creado', 'revisado'];
  const csv = [cab.join(',')].concat(filas.map(c => cab.map(k =>
    esc(k === 'numeros' ? numerosDe(c.id).map(n => String(n).padStart(3, '0')).join(' ') : c[k])).join(','))).join('\n');
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="barax-compras.csv"' });
  res.send('﻿' + csv);
});

// ───────── estáticos ─────────
// La página siempre se pide fresca, y cada archivo que usa lleva la "huella" de su contenido (?v=…).
// Así, cuando se publica una versión nueva, ningún navegador mezcla estilos viejos con la página nueva.
const PUBLIC = path.join(__dirname, 'public');
const huellas = new Map();
function huella(ruta) {
  if (!huellas.has(ruta)) {
    try { huellas.set(ruta, crypto.createHash('sha1').update(fs.readFileSync(path.join(PUBLIC, ruta))).digest('hex').slice(0, 10)); }
    catch { huellas.set(ruta, null); }
  }
  return huellas.get(ruta);
}
const paginaHtml = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8')
  .replace(/(src|href|content|poster)="\/((?:css|js|img|video)\/[^"?#]+)"/g, (m, attr, ruta) => {
    const v = huella(ruta);
    return v ? `${attr}="/${ruta}?v=${v}"` : m;
  });
function enviarPagina(req, res, status = 200) {
  res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).send(paginaHtml);
}
app.get(['/', '/index.html'], (req, res) => enviarPagina(req, res));
app.use(express.static(PUBLIC, {
  index: false,
  setHeaders: res => res.set('Cache-Control', res.req.query.v ? 'public, max-age=31536000, immutable' : 'public, max-age=300'),
}));
app.use((req, res) => enviarPagina(req, res, 404));

app.listen(PORT, () => console.log(`✨ Baráx encendido en http://localhost:${PORT}`));
