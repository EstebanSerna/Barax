// Base de datos SQLite (módulo nativo de Node, sin dependencias).
// En Railway, DATA_DIR debe apuntar al volumen montado (por ejemplo /data).
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'comprobantes');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'barax.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS compras (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo        TEXT NOT NULL UNIQUE,
    nombre        TEXT NOT NULL,
    documento     TEXT NOT NULL,
    telefono      TEXT NOT NULL,
    email         TEXT,
    ciudad        TEXT,
    cantidad      INTEGER NOT NULL,
    total         INTEGER NOT NULL,
    mensaje       TEXT,
    publico       INTEGER NOT NULL DEFAULT 1,
    ref_propio    TEXT NOT NULL UNIQUE,
    ref_origen    TEXT,
    comprobante   TEXT NOT NULL,
    estado        TEXT NOT NULL DEFAULT 'pendiente',
    nota_admin    TEXT,
    creado        TEXT NOT NULL DEFAULT (datetime('now')),
    revisado      TEXT
  );

  CREATE TABLE IF NOT EXISTS boletas (
    numero    INTEGER PRIMARY KEY,
    compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_compras_estado ON compras(estado);
  CREATE INDEX IF NOT EXISTS idx_compras_doc ON compras(documento);
  CREATE INDEX IF NOT EXISTS idx_compras_ref ON compras(ref_origen);

  -- Personas de la tribu que pueden entrar al panel a verificar pagos
  CREATE TABLE IF NOT EXISTS usuarios (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre   TEXT NOT NULL,
    usuario  TEXT NOT NULL UNIQUE,
    clave    TEXT NOT NULL,
    activo   INTEGER NOT NULL DEFAULT 1,
    creado   TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
// Quién aprobó o rechazó cada compra
try { db.exec('ALTER TABLE compras ADD COLUMN revisado_por TEXT'); } catch { /* ya existe */ }
// Solicitudes de acceso: quien se registra queda esperando a que la administración lo apruebe
try { db.exec('ALTER TABLE usuarios ADD COLUMN solicitud INTEGER NOT NULL DEFAULT 0'); } catch { /* ya existe */ }
try { db.exec('ALTER TABLE usuarios ADD COLUMN telefono TEXT'); } catch { /* ya existe */ }

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function codigoAleatorio(largo) {
  const bytes = crypto.randomBytes(largo);
  let s = '';
  for (let i = 0; i < largo; i++) s += ALFABETO[bytes[i] % ALFABETO.length];
  return s;
}

function codigoUnico(columna, largo) {
  const stmt = db.prepare(`SELECT 1 FROM compras WHERE ${columna} = ?`);
  for (;;) {
    const c = codigoAleatorio(largo);
    if (!stmt.get(c)) return c;
  }
}

/**
 * Crea una compra y le asigna números al azar entre los disponibles.
 * Node ejecuta esto de forma sincrónica, así que no hay dos compras
 * tomando el mismo número al tiempo.
 */
function crearCompra(datos, totalBoletas) {
  const ocupados = new Set(db.prepare('SELECT numero FROM boletas').all().map(r => r.numero));
  const libres = [];
  for (let n = 0; n < totalBoletas; n++) if (!ocupados.has(n)) libres.push(n);
  if (libres.length < datos.cantidad) {
    const err = new Error(libres.length === 0
      ? 'Ya no quedan boletas. Gracias por querer sumarte.'
      : `Solo quedan ${libres.length} boletas disponibles.`);
    err.status = 409;
    throw err;
  }

  // Fisher–Yates parcial con aleatoriedad criptográfica.
  for (let i = 0; i < datos.cantidad; i++) {
    const j = i + crypto.randomInt(libres.length - i);
    [libres[i], libres[j]] = [libres[j], libres[i]];
  }
  const numeros = libres.slice(0, datos.cantidad).sort((a, b) => a - b);

  const codigo = codigoUnico('codigo', 8);
  const refPropio = codigoUnico('ref_propio', 6);

  db.exec('BEGIN IMMEDIATE');
  try {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO compras (codigo, nombre, documento, telefono, email, ciudad, cantidad, total,
                           mensaje, publico, ref_propio, ref_origen, comprobante)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(codigo, datos.nombre, datos.documento, datos.telefono, datos.email, datos.ciudad,
      datos.cantidad, datos.total, datos.mensaje, datos.publico ? 1 : 0, refPropio,
      datos.refOrigen, datos.comprobante);
    const ins = db.prepare('INSERT INTO boletas (numero, compra_id) VALUES (?, ?)');
    for (const n of numeros) ins.run(n, lastInsertRowid);
    db.exec('COMMIT');
    return { id: Number(lastInsertRowid), codigo, refPropio, numeros };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function numerosDe(compraId) {
  return db.prepare('SELECT numero FROM boletas WHERE compra_id = ? ORDER BY numero')
    .all(compraId).map(r => r.numero);
}

module.exports = { db, crearCompra, numerosDe, UPLOADS_DIR, DATA_DIR };
