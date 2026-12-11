/* ═══════════════════════════════════════════════
   Participa: pasos, pago, comprobante, revelación
   y la tarjeta para contagiar la luz.
   ═══════════════════════════════════════════════ */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const B = () => window.Barax;

  const form = $('#wizard');
  let paso = 1;
  let qty = 1;
  let precio = 20000;
  let maximo = 20;

  // ── Referido: quien te invitó ──
  const params = new URLSearchParams(location.search);
  const refUrl = (params.get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (refUrl) localStorage.setItem('barax_ref', refUrl);
  const ref = refUrl || localStorage.getItem('barax_ref') || '';
  if (ref) {
    const b = $('#refBanner');
    b.hidden = false;
    b.textContent = 'Alguien que te quiere te trajo hasta aquí. Tu luz también va a contar como suya.';
  }

  document.addEventListener('barax:config', e => {
    const cfg = e.detail;
    precio = cfg.boletas.precio;
    maximo = cfg.boletas.maximoPorCompra;
    const cont = $('#cuentas');
    cont.innerHTML = '';
    cfg.pago.cuentas.forEach(c => {
      const d = document.createElement('div');
      d.className = 'cuenta';
      d.innerHTML = '<span class="cuenta__medio"></span><span class="cuenta__num"><b></b><small></small></span><button type="button">Copiar</button>';
      $('.cuenta__medio', d).textContent = c.medio;
      $('b', d).textContent = c.numero;
      $('small', d).textContent = c.titular;
      $('button', d).addEventListener('click', () => copiar(c.numero.replace(/[^\w@.-]/g, ''), `${c.medio} copiado`));
      cont.appendChild(d);
    });
    setQty(qty);
  });

  // ── Paso 1: cantidad ──
  function setQty(n) {
    qty = Math.min(maximo, Math.max(1, n));
    const out = $('#qtyN');
    if (document.activeElement !== out || Number(out.value) !== qty) out.value = qty;
    out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
    const total = B().fmtMoney(qty * precio);
    $('#qtyTotal').textContent = total;
    $('#payTotal').textContent = total;
    $$('.chip').forEach(c => c.classList.toggle('is-active', Number(c.dataset.set) === qty));
  }
  $$('[data-qty]').forEach(b => b.addEventListener('click', () => setQty(qty + Number(b.dataset.qty))));
  $('#qtyN').addEventListener('input', e => { const n = parseInt(e.target.value, 10); if (n > 0) setQty(n); });
  $('#qtyN').addEventListener('blur', e => { e.target.value = qty; });
  $$('[data-set]').forEach(b => b.addEventListener('click', () => setQty(Number(b.dataset.set))));

  // ── Navegación entre pasos ──
  function irA(n) {
    paso = n;
    $$('.step', form).forEach(s => s.classList.toggle('is-active', Number(s.dataset.step) === n));
    $$('.wizard__steps span').forEach((s, i) => s.classList.toggle('is-active', i < n));
    $('#formError').textContent = '';
    const top = form.getBoundingClientRect().top + scrollY - 100;
    if (Math.abs(scrollY - top) > 200) scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function validarPaso2() {
    const f = form.elements;
    const errores = [];
    const marca = (el, mal) => el.classList.toggle('is-bad', mal);
    const nombreMal = f.nombre.value.trim().split(/\s+/).length < 2;
    marca(f.nombre, nombreMal); if (nombreMal) errores.push('Escribe tu nombre y apellido.');
    const tel = f.telefono.value.replace(/\D/g, '').slice(-10);
    const telMal = !/^3\d{9}$/.test(tel);
    marca(f.telefono, telMal); if (telMal) errores.push('El celular debe tener 10 dígitos y empezar por 3.');
    if (errores.length) { B().toast(errores[0]); return false; }
    return true;
  }

  $$('[data-next]', form).forEach(b => b.addEventListener('click', () => {
    if (paso === 2 && !validarPaso2()) return;
    irA(paso + 1);
  }));
  $$('[data-prev]', form).forEach(b => b.addEventListener('click', () => irA(paso - 1)));
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && paso < 3) { e.preventDefault(); $('[data-next]', $(`.step[data-step="${paso}"]`)).click(); }
  });

  // ── Comprobante ──
  const drop = $('#drop');
  const file = $('input[type=file]', drop);
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, () => drop.classList.add('is-over')));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, () => drop.classList.remove('is-over')));
  file.addEventListener('change', () => {
    const f = file.files[0];
    const prev = $('.drop__preview', drop);
    if (!f) { drop.classList.remove('has-file'); prev.hidden = true; return; }
    if (f.size > 8 * 1024 * 1024) { B().toast('El archivo pesa más de 8 MB.'); file.value = ''; return; }
    drop.classList.add('has-file');
    $('.drop__icon', drop).textContent = '✓';
    $('.drop__text', drop).innerHTML = '<b></b><br>Toca para cambiarlo';
    $('.drop__text b', drop).textContent = f.name;
    if (f.type.startsWith('image/')) { prev.src = URL.createObjectURL(f); prev.hidden = false; } else prev.hidden = true;
  });

  // ── Envío ──
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#formError');
    err.textContent = '';
    if (!file.files[0]) { err.textContent = 'Sube el comprobante de la transferencia.'; return; }
    if (!form.elements.acepta.checked) { err.textContent = 'Necesitamos tu autorización para tratar tus datos.'; return; }

    const fd = new FormData(form);
    fd.set('cantidad', qty);
    fd.set('publico', form.elements.publico.checked ? 'true' : 'false');
    fd.set('acepta', 'true');
    if (ref) fd.set('ref', ref);

    const btn = $('#submitBtn');
    btn.disabled = true;
    btn.textContent = 'Encendiendo…';
    try {
      const r = await fetch('/api/participar', { method: 'POST', body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'No se pudo completar.');
      localStorage.setItem('barax_mia', JSON.stringify(data));
      revelar(data);
      form.reset();
      setQty(1);
      $('#drop').classList.remove('has-file');
      $('.drop__icon', drop).textContent = '↑';
      $('.drop__text', drop).innerHTML = '<b>Sube tu comprobante</b><br>Captura de pantalla o PDF · máx. 8 MB';
      $('.drop__preview', drop).hidden = true;
      irA(1);
      B().refreshStats();
    } catch (ex) {
      err.textContent = ex.message;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Encender mi luz';
    }
  });

  // ═════════ Revelación de los números ═════════
  const modal = $('#revealModal');
  let ultima = null;

  function revelar(data) {
    ultima = data;
    $('#revealName').textContent = data.nombre;
    $('#revealCode').textContent = data.codigo;
    const slots = $('#slots');
    slots.innerHTML = '';
    slots.classList.toggle('slots--few', data.numeros.length <= 3);
    modal.hidden = false;
    modal.classList.add('is-open');
    document.body.classList.add('is-locked');
    $('#revealClose').focus();

    data.numeros.forEach((n, idx) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const digitos = B().pad3(n).split('');
      digitos.forEach((d, j) => {
        const cel = document.createElement('span');
        cel.className = 'slot__d';
        const reel = document.createElement('span');
        reel.className = 'slot__reel';
        const vueltas = reduceMotion ? 0 : 2 + j + Math.min(idx, 4);
        const seq = [];
        for (let k = 0; k < vueltas * 10; k++) seq.push(k % 10);
        seq.push(Number(d));
        reel.innerHTML = seq.map(x => `<span>${x}</span>`).join('');
        cel.appendChild(reel);
        slot.appendChild(cel);
        const dur = reduceMotion ? 0 : 1400 + j * 450 + idx * 180;
        requestAnimationFrame(() => {
          reel.style.transition = `transform ${dur}ms cubic-bezier(.12,.75,.2,1)`;
          reel.style.transform = `translateY(-${(seq.length - 1) * 1.1}em)`;
        });
        reel.style.fontSize = 'inherit';
      });
      slots.appendChild(slot);
      setTimeout(() => slot.classList.add('is-in'), 120 * idx);
    });

    const fin = reduceMotion ? 0 : 1400 + 2 * 450 + Math.min(data.numeros.length, 6) * 180;
    setTimeout(() => { confeti(); if (window.Montana) Montana.flare(data.numeros); }, fin);

    const link = enlace(data.ref);
    const nums = data.numeros.map(B().pad3).join(', ');
    const causa = B().config?.comunidad?.causaCorta || 'la cancha de los niños de una comunidad de Medellín';
    const texto = `Acabo de encender ${data.numeros.length === 1 ? 'una luz' : data.numeros.length + ' luces'} para ${causa} con la tribu Baráx ⚽✨ (${data.numeros.length === 1 ? 'mi número' : 'mis números'}: ${nums}).\n\nSon mil boletas de $20.000 para que unos niños tengan dónde jugar. Mil personas. Una misma montaña.\n¿Encendemos la tuya? ${link}`;
    $('#shareWa').href = `https://wa.me/?text=${encodeURIComponent(texto)}`;
    // La imagen se prepara desde ya: así, al tocar "Compartir", el celular abre su menú al instante
    data.texto = texto;
    data.historia = generarHistoria(data);
  }

  function cerrar() {
    modal.hidden = true;
    modal.classList.remove('is-open');
    document.body.classList.remove('is-locked');
  }
  $('#revealClose').addEventListener('click', cerrar);
  modal.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) cerrar(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) cerrar(); });

  const enlace = r => `${location.origin}/r/${r}`;
  async function copiar(txt, msg) {
    try { await navigator.clipboard.writeText(txt); B().toast(msg || 'Copiado'); }
    catch { prompt('Copia este texto:', txt); }
  }
  $('#shareCopy').addEventListener('click', () => ultima && copiar(enlace(ultima.ref), 'Tu enlace quedó copiado'));
  $('#shareStory').addEventListener('click', () => ultima && compartirHistoria(ultima));

  // ── Confeti de luz ──
  function confeti() {
    if (reduceMotion) return;
    const c = $('#confetti');
    const ctx = c.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colores = ['#ffc861', '#ffb03b', '#ff7a3d', '#ff5f7e', '#f4ecdf'];
    const ps = Array.from({ length: 180 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.42,
      vx: (Math.random() - 0.5) * 18, vy: -Math.random() * 16 - 4,
      r: Math.random() * 4 + 2, c: colores[(Math.random() * colores.length) | 0],
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, f: Math.random() < 0.4,
    }));
    let t = 0;
    (function frame() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of ps) {
        p.vy += 0.38; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - t / 170);
        ctx.fillStyle = p.c;
        if (p.f) { ctx.shadowColor = p.c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.7, 0, 6.28); ctx.fill(); }
        else ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        ctx.restore();
      }
      if (++t < 180) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

  // ── Historia para Instagram / WhatsApp (1080 × 1920) ──
  // data.encendida = true cuando la tribu ya verificó el pago
  async function generarHistoria(data) {
    await document.fonts.ready;
    const W = 1080, H = 1920;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07060f'); bg.addColorStop(0.6, '#140e2c'); bg.addColorStop(1, '#2a1630');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const halo = g.createRadialGradient(W / 2, 880, 0, W / 2, 880, 700);
    halo.addColorStop(0, 'rgba(255,190,90,0.30)'); halo.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = halo; g.fillRect(0, 0, W, H);

    // Estrellas
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(244,236,223,${Math.random() * 0.5 + 0.1})`;
      g.beginPath(); g.arc(Math.random() * W, Math.random() * H * 0.6, Math.random() * 2 + 0.4, 0, 6.28); g.fill();
    }
    // Montaña con luces
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) g.lineTo(x, 1560 - 260 * Math.sin((x / W) * Math.PI * 0.9 + 0.2) + 30 * Math.sin(x / 47));
    g.lineTo(W, H); g.closePath();
    g.fillStyle = '#0c0920'; g.fill();
    for (let i = 0; i < 320; i++) {
      const x = Math.random() * W;
      const top = 1560 - 260 * Math.sin((x / W) * Math.PI * 0.9 + 0.2) + 40;
      const y = top + Math.random() * (H - top);
      const on = Math.random() < 0.45;
      g.fillStyle = on ? 'rgba(255,200,97,0.95)' : 'rgba(190,180,230,0.22)';
      if (on) { g.shadowColor = '#ffc861'; g.shadowBlur = 14; }
      g.beginPath(); g.arc(x, y, on ? 2.6 : 1.6, 0, 6.28); g.fill();
      g.shadowBlur = 0;
    }

    g.textAlign = 'center';
    const logo = await cargarImagen('/img/barax-simbolo.png').catch(() => null);
    if (logo) {
      const lw = 120, lh = lw * logo.height / logo.width;
      g.shadowColor = 'rgba(255,110,40,0.6)'; g.shadowBlur = 40;
      g.drawImage(logo, W / 2 - lw / 2, 50, lw, lh);
      g.shadowBlur = 0;
    }
    g.fillStyle = '#ffc861';
    g.font = '700 26px Manrope, sans-serif';
    g.fillText('T R I B U   B A R Á X', W / 2, 230);

    g.fillStyle = '#f4ecdf';
    g.font = '300 92px Fraunces, serif';
    g.fillText(data.encendida ? 'Mi luz ya está' : 'Encendí una luz', W / 2, 400);
    g.font = 'italic 300 92px Fraunces, serif';
    g.fillStyle = '#ffc861';
    g.fillText(data.encendida ? 'encendida.' : 'para su cancha.', W / 2, 505);

    // Números
    const nums = data.numeros.map(n => B().pad3(n));
    const mostrar = nums.slice(0, 6);
    const tam = mostrar.length === 1 ? 260 : mostrar.length <= 3 ? 160 : 110;
    g.font = `400 ${tam}px Fraunces, serif`;
    g.shadowColor = 'rgba(255,200,97,0.8)'; g.shadowBlur = 50;
    g.fillStyle = '#ffd88a';
    const filas = [];
    for (let i = 0; i < mostrar.length; i += 3) filas.push(mostrar.slice(i, i + 3).join('   '));
    const y0 = 830 - ((filas.length - 1) * tam * 1.05) / 2 + tam * 0.35;
    filas.forEach((f, i) => g.fillText(f, W / 2, y0 + i * tam * 1.05));
    g.shadowBlur = 0;
    if (nums.length > 6) { g.font = '600 34px Manrope'; g.fillStyle = '#b9b0c9'; g.fillText(`y ${nums.length - 6} más`, W / 2, y0 + filas.length * tam * 1.05); }

    g.fillStyle = '#b9b0c9';
    g.font = '500 40px Manrope, sans-serif';
    const causa = B().config?.comunidad?.causaCorta || 'la cancha de los niños';
    wrap(g, `Mil boletas para que unos niños tengan dónde jugar. Por ${causa}.`, W / 2, 1090, 820, 56);

    g.fillStyle = '#f4ecdf';
    g.font = 'italic 400 58px Fraunces, serif';
    g.fillText('¿Encendemos la tuya?', W / 2, 1700);
    g.fillStyle = '#ffc861';
    g.font = '700 38px Manrope, sans-serif';
    g.fillText(enlace(data.ref).replace(/^https?:\/\//, ''), W / 2, 1780);

    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    return new File([blob], `barax-${nums[0]}.png`, { type: 'image/png' });
  }

  // Abre el menú de compartir del celular (Instagram, WhatsApp…) con la imagen y el enlace.
  async function compartirHistoria(data) {
    const link = enlace(data.ref);
    const texto = data.texto || `${data.encendida ? 'Mi luz ya está encendida' : 'Encendí una luz'} para la cancha de los niños de Altos de la Torre con la tribu Baráx ⚽✨\n¿Encendemos la tuya? ${link}`;
    // El enlace queda copiado: en Instagram se pega con el sticker "Enlace"
    try { navigator.clipboard?.writeText(link).catch(() => {}); } catch { /* sin portapapeles */ }
    const archivo = await (data.historia || (data.historia = generarHistoria(data)));
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: texto });
        B().toast('Tu enlace quedó copiado: en Instagram pégalo con el sticker «Enlace» ✨');
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(archivo);
    a.download = archivo.name;
    a.click();
    B().toast('Tu historia se descargó y tu enlace quedó copiado. Súbela y pega el enlace ✨');
  }
  window.BaraxHistoria = { compartir: compartirHistoria, generar: generarHistoria };

  function cargarImagen(src) {
    return new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
  }

  function wrap(g, text, x, y, max, lh) {
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > max && line) { g.fillText(line, x, y); line = w; y += lh; }
      else line = test;
    }
    g.fillText(line, x, y);
  }
})();
