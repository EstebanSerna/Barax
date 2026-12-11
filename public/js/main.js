/* ═══════════════════════════════════════════════
   Baráx · interacciones generales
   ═══════════════════════════════════════════════ */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmtMoney = n => '$' + Math.round(n).toLocaleString('es-CO');
  const fmtNum = n => Math.round(n).toLocaleString('es-CO');
  const pad3 = n => String(n).padStart(3, '0');

  const Barax = (window.Barax = { config: null, stats: null, fmtMoney, pad3, toast });

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  // ── A dónde llega cada enlace ──
  // El enlace de la página siempre abre en el inicio. Solo el enlace del mensaje de aprobación
  // (/luz/CODIGO) lleva al muro de gratitud, con la bienvenida de esa persona.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const luzRef = (new URLSearchParams(location.search).get('luz') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (!luzRef && location.hash) history.replaceState(null, '', location.pathname + location.search);
  // Mientras corre la intro la página queda arriba (si viene de /luz, después baja al muro)
  scrollTo(0, 0);
  addEventListener('load', () => scrollTo(0, 0));

  // ── Intro ──
  window.addEventListener('load', () => {
    setTimeout(() => {
      $('#intro').classList.add('is-done');
      document.body.classList.add('is-ready');
    }, reduceMotion ? 0 : 1300);
  });
  // Seguro por si load tarda (fuentes lentas)
  setTimeout(() => { $('#intro').classList.add('is-done'); document.body.classList.add('is-ready'); }, 3500);

  // ── Navegación que se esconde al bajar ──
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    const nav = $('#nav');
    nav.classList.toggle('is-scrolled', y > 40);
    nav.classList.toggle('is-hidden', y > 500 && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
  }, { passive: true });

  // ── Revelado al entrar en pantalla ──
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  const observe = el => io.observe(el);
  $$('.reveal, .pasos').forEach(observe);

  // ── Manifiesto: las palabras se encienden con el scroll ──
  const manifesto = $('[data-words]');
  const doradas = ['roto.', 'ciudad,', 'misma', 'cancha,', 'risa.'];
  manifesto.innerHTML = manifesto.textContent.trim().split(/\s+/)
    .map(w => `<span class="w${doradas.includes(w) ? ' is-gold' : ''}">${w}</span>`).join(' ');
  const words = $$('.w', manifesto);
  function litWords() {
    const r = manifesto.getBoundingClientRect();
    const start = innerHeight * 0.85, end = innerHeight * 0.35;
    const p = Math.min(1, Math.max(0, (start - r.top) / (r.height + start - end)));
    const n = Math.round(p * words.length * 1.05);
    words.forEach((w, i) => w.classList.toggle('is-lit', i < n));
  }
  if (reduceMotion) words.forEach(w => w.classList.add('is-lit'));
  else { addEventListener('scroll', litWords, { passive: true }); litWords(); }

  // ── Brillo que sigue al cursor ──
  const glow = $('.cursor-glow');
  if (matchMedia('(hover: hover)').matches && !reduceMotion) {
    document.body.classList.add('has-cursor');
    let gx = 0, gy = 0, tx = 0, ty = 0;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function follow() {
      gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
      glow.style.transform = `translate(${gx}px, ${gy}px)`;
      requestAnimationFrame(follow);
    })();
  }

  // ── Botones magnéticos ──
  if (matchMedia('(hover: hover)').matches && !reduceMotion) {
    document.addEventListener('pointermove', e => {
      const b = e.target.closest('.magnetic');
      $$('.magnetic.is-mag').forEach(x => { if (x !== b) { x.classList.remove('is-mag'); x.style.setProperty('--bx', '0px'); x.style.setProperty('--by', '0px'); } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.classList.add('is-mag');
      b.style.setProperty('--bx', ((e.clientX - r.left - r.width / 2) * 0.25) + 'px');
      b.style.setProperty('--by', ((e.clientY - r.top - r.height / 2) * 0.35) + 'px');
    });
  }

  // ── Tarjetas con inclinación 3D ──
  if (matchMedia('(hover: hover)').matches && !reduceMotion) {
    $$('.tilt').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.transition = 'transform .15s ease-out';
        card.style.transform = `perspective(1000px) rotateX(${(0.5 - py) * 9}deg) rotateY(${(px - 0.5) * 11}deg)`;
        card.style.setProperty('--mx', px * 100 + '%');
        card.style.setProperty('--my', py * 100 + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.style.transition = '';
        card.style.transform = '';
      });
    });
  }

  // ── Videos de la historia: se reproducen aquí mismo, uno a la vez ──
  const videos = $$('.video');
  videos.forEach(fig => {
    const v = $('video', fig), btn = $('.video__play', fig);
    btn.addEventListener('click', () => {
      videos.forEach(o => { const ov = $('video', o); if (ov !== v && !ov.paused) ov.pause(); });
      v.controls = true;
      v.play();
    });
    v.addEventListener('play', () => fig.classList.add('is-playing'));
    v.addEventListener('pause', () => { if (!v.seeking) fig.classList.remove('is-playing'); });
    v.addEventListener('ended', () => { fig.classList.remove('is-playing'); v.controls = false; v.load(); });
  });
  // Si el video sale de la pantalla, se pausa
  const fuera = new IntersectionObserver(es => es.forEach(e => {
    const v = $('video', e.target);
    if (!e.isIntersecting && !v.paused) v.pause();
  }), { threshold: 0.2 });
  videos.forEach(fig => fuera.observe(fig));
  // Pista de deslizar en celular: el punto activo sigue al video visible
  const carril = $('.videos'), puntos = $$('.videos__hint span');
  if (carril && puntos.length) carril.addEventListener('scroll', () => {
    const i = carril.scrollLeft > (carril.scrollWidth - carril.clientWidth) / 2 ? 1 : 0;
    puntos.forEach((p, k) => p.classList.toggle('is-on', k === i));
  }, { passive: true });

  // ── Contador animado ──
  function animateNumber(el, to, format) {
    const from = Number(el.dataset.v || 0);
    el.dataset.v = to;
    const f = format === 'money' ? fmtMoney : fmtNum;
    if (reduceMotion || from === to) { el.textContent = f(to); return; }
    const t0 = performance.now(), dur = 1800;
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = f(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  // ── Configuración ──
  const get = (obj, path) => path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
  async function loadConfig() {
    const cfg = await fetch('/api/config').then(r => r.json());
    Barax.config = cfg;
    $$('[data-cfg]').forEach(el => { const v = get(cfg, el.dataset.cfg); if (v != null) el.textContent = v; });

    // Destino del dinero
    const dest = $('#destino');
    dest.innerHTML = '';
    cfg.destino.forEach((d, i) => {
      const art = document.createElement('article');
      art.className = 'destino reveal';
      art.style.setProperty('--d', i * 0.12 + 's');
      art.style.setProperty('--w', d.porcentaje + '%');
      art.innerHTML = `<div class="destino__top"><h4></h4><span class="destino__pct">${Number(d.porcentaje)}%</span></div><p></p><div class="destino__bar"><span></span></div>`;
      $('h4', art).textContent = d.titulo;
      $('p', art).textContent = d.detalle;
      dest.appendChild(art);
      observe(art);
    });

    // Sin número de autorización todavía: no mostramos la línea
    if (!cfg.sorteo.autorizacion) $('.premio__auth').hidden = true;


    // Fecha del sorteo y cuenta regresiva
    const fecha = new Date(cfg.sorteo.fecha);
    const fechaTxt = fecha.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
    $('#fechaSorteo').textContent = fechaTxt.charAt(0).toUpperCase() + fechaTxt.slice(1);
    const cd = k => $(`[data-cd="${k}"]`);
    function tick() {
      let s = Math.max(0, Math.floor((fecha - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s %= 86400;
      const h = Math.floor(s / 3600); s %= 3600;
      const m = Math.floor(s / 60); s %= 60;
      cd('d').textContent = String(d).padStart(2, '0');
      cd('h').textContent = String(h).padStart(2, '0');
      cd('m').textContent = String(m).padStart(2, '0');
      cd('s').textContent = String(s).padStart(2, '0');
    }
    tick(); setInterval(tick, 1000);

    // Pie de página
    const fl = $('#footerLinks');
    const links = [];
    if (cfg.contacto.instagram) links.push([`https://instagram.com/${cfg.contacto.instagram}`, 'Instagram']);
    if (cfg.contacto.whatsapp) links.push([`https://wa.me/${cfg.contacto.whatsapp}`, 'WhatsApp']);
    if (cfg.contacto.email) links.push([`mailto:${cfg.contacto.email}`, cfg.contacto.email]);
    links.forEach(([href, txt]) => { const a = document.createElement('a'); a.href = href; a.textContent = txt; a.target = '_blank'; a.rel = 'noopener'; fl.appendChild(a); });

    document.dispatchEvent(new CustomEvent('barax:config', { detail: cfg }));
  }

  // ── Estadísticas y mapa de boletas ──
  const grid = $('#grid');
  const cells = [];
  for (let i = 0; i < 1000; i++) {
    const c = document.createElement('i');
    c.dataset.n = i;
    c.style.setProperty('--dl', (Math.random() * 1.6).toFixed(2) + 's');
    cells.push(c);
  }
  grid.append(...cells);
  const hover = $('#gridHover');
  const estadoTxt = { '0': 'disponible', '1': 'en verificación', '2': 'encendida ✦' };
  grid.addEventListener('pointerover', e => {
    const n = e.target.dataset.n;
    if (n == null || !Barax.stats) return;
    hover.textContent = `Número ${pad3(n)} · ${estadoTxt[Barax.stats.mapa[n]]}`;
  });

  let gridLit = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !gridLit && Barax.stats) { gridLit = true; paintGrid(true); }
  }, { threshold: 0.2 }).observe(grid);

  function paintGrid(animate) {
    const mapa = Barax.stats.mapa;
    grid.classList.toggle('is-lighting', animate);
    for (let i = 0; i < 1000; i++) {
      const st = mapa[i];
      cells[i].className = st === '2' ? 'a' : st === '1' ? 'p' : '';
    }
    if (animate) setTimeout(() => grid.classList.remove('is-lighting'), 3000);
  }

  async function loadStats() {
    try {
      const s = await fetch('/api/stats').then(r => r.json());
      Barax.stats = s;
      $$('[data-stat]').forEach(el => {
        const v = s[el.dataset.stat];
        if (typeof v === 'number') animateNumber(el, v, el.dataset.format);
      });
      const pct = (s.aprobadas / s.total) * 100;
      const pend = ((s.aprobadas + s.pendientes) / s.total) * 100;
      const bar = $('#metaBar');
      const setBar = () => {
        $('#metaFill').style.width = Math.max(pct, 0.6) + '%';
        $('#metaPend').style.width = pend + '%';
        $('#metaPct').textContent = (pct < 10 ? pct.toFixed(1) : Math.round(pct)) + '%';
        bar.setAttribute('aria-valuenow', pct.toFixed(1));
      };
      if (bar.classList.contains('is-in')) setBar();
      else new IntersectionObserver(([e], o) => { if (e.isIntersecting) { setBar(); o.disconnect(); } }, { threshold: 0.5 }).observe(bar);

      if (window.Montana) Montana.setMapa(s.mapa);
      document.dispatchEvent(new CustomEvent('barax:stats', { detail: s }));
      if (gridLit) paintGrid(false);
    } catch (e) { console.warn('stats', e); }
  }
  Barax.refreshStats = loadStats;

  // ── Muro de gratitud ──
  async function loadMuro() {
    try {
      const { apoyos, contagios } = await fetch('/api/muro').then(r => r.json());
      const pill = a => {
        const el = document.createElement('span');
        el.className = 'pill';
        el.innerHTML = '<i></i><span></span><small></small>';
        el.children[1].textContent = a.nombre;
        if (Barax.miNombre && a.nombre === Barax.miNombre) el.classList.add('pill--tuya');
        el.children[2].textContent = a.ciudad ? `· ${a.ciudad}` : '';
        return el;
      };
      // Cada banda tiene UNA sola pista con el contenido repetido dos veces.
      // Se desplaza -50 %: así las dos mitades nunca se desfasan ni se montan.
      const huella = JSON.stringify(apoyos.map(a => a.nombre + a.ciudad));
      if (huella !== loadMuro.huella) {
        loadMuro.huella = huella;
        const bandas = $$('.marquee');
        if (!apoyos.length) {
          bandas[0].classList.add('marquee--empty');
          bandas[0].innerHTML = '<div class="marquee__track"><span class="pill pill--empty"></span></div>';
          $('.pill--empty', bandas[0]).textContent = 'Aquí va a estar tu nombre. Y el de todos los que digan sí.';
          bandas[1].hidden = true;
        } else {
          const mitad = Math.ceil(apoyos.length / 2);
          const filas = [apoyos.slice(0, mitad), apoyos.slice(mitad).length ? apoyos.slice(mitad) : apoyos.slice(0, mitad)];
          bandas.forEach((banda, i) => {
            banda.hidden = false;
            banda.classList.remove('marquee--empty');
            let items = filas[i].slice();
            while (items.length < 8) items = items.concat(filas[i]);
            const track = document.createElement('div');
            track.className = 'marquee__track';
            track.style.setProperty('--dur', Math.max(30, items.length * 4.5) + 's');
            for (let copia = 0; copia < 2; copia++) {
              items.forEach(a => {
                const el = pill(a);
                if (copia) el.setAttribute('aria-hidden', 'true');
                track.appendChild(el);
              });
            }
            banda.replaceChildren(track);
          });
        }
      }

      const msgs = $('#mensajes');
      msgs.innerHTML = '';
      const conMensaje = apoyos.filter(a => a.mensaje).slice(0, 8);
      if (!conMensaje.length) {
        const m = document.createElement('div');
        m.className = 'mensaje mensaje--empty reveal';
        m.textContent = 'Los mensajes que dejen quienes participan van a vivir aquí. Palabras para una comunidad que también nos está enseñando algo.';
        msgs.appendChild(m); observe(m);
      }
      conMensaje.forEach((a, i) => {
        const m = document.createElement('figure');
        m.className = 'mensaje reveal' + (Barax.miNombre && a.nombre === Barax.miNombre ? ' mensaje--tuyo' : '');
        m.style.setProperty('--d', (i % 4) * 0.08 + 's');
        m.innerHTML = '<blockquote></blockquote><cite></cite>';
        $('blockquote', m).textContent = a.mensaje;
        $('cite', m).textContent = `— ${a.nombre}${a.ciudad ? ', ' + a.ciudad : ''}`;
        msgs.appendChild(m); observe(m);
      });

      const ol = $('#contagios');
      ol.innerHTML = '';
      if (!contagios.length) {
        ol.innerHTML = '<li class="empty">Todavía nadie. Puede ser tu nombre el primero.</li>';
      }
      contagios.forEach(c => {
        const li = document.createElement('li');
        li.innerHTML = '<span></span><b></b>';
        li.children[0].textContent = c.nombre;
        li.children[1].textContent = `${c.boletas} ${c.boletas === 1 ? 'luz' : 'luces'}`;
        ol.appendChild(li);
      });
    } catch (e) { console.warn('muro', e); }
  }

  // ── Consulta de boletas ──
  $('#consultaForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    const res = $('#consultaRes');
    res.innerHTML = '';
    const r = await fetch('/api/consulta', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefono: f.telefono.value }),
    });
    const data = await r.json();
    if (!r.ok) { res.innerHTML = '<p class="form-error"></p>'; res.firstChild.textContent = data.error; return; }
    const etiquetas = { pendiente: 'En verificación', aprobada: 'Encendida ✦', rechazada: 'No verificada' };
    data.forEach(c => {
      const box = document.createElement('div');
      box.className = 'resultado';
      box.innerHTML = `<span class="estado estado--${c.estado}">${etiquetas[c.estado]}</span><div class="resultado__nums"></div><small></small>`;
      const nums = $('.resultado__nums', box);
      if (c.numeros.length) c.numeros.forEach(n => { const t = document.createElement('span'); t.className = 'num-tag'; t.textContent = pad3(n); nums.appendChild(t); });
      else nums.textContent = 'Los números de esta compra se liberaron.';
      box.lastChild.textContent = `Código ${c.codigo}`;
      // Luz encendida: se puede compartir como reconocimiento, con su enlace para que alguien más se sume
      if (c.estado === 'aprobada' && c.numeros.length && window.BaraxHistoria) {
        const datos = { ...c, encendida: true };
        datos.historia = BaraxHistoria.generar(datos);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--gold resultado__share';
        btn.textContent = 'Compartir mi luz encendida';
        btn.addEventListener('click', () => BaraxHistoria.compartir(datos));
        box.appendChild(btn);
      }
      res.appendChild(box);
    });
  });

  // ── Bienvenida al muro (enlace del mensaje de aprobación) ──
  async function bienvenida() {
    if (!luzRef) return;
    const caja = $('#bienvenida');
    try {
      const r = await fetch(`/api/luz/${luzRef}`);
      if (r.ok) {
        const d = await r.json();
        if (d.publico) Barax.miNombre = d.nombrePublico;
        $('[data-b="nombre"]', caja).textContent = d.nombre;
        const nums = $('[data-b="nums"]', caja);
        d.numeros.forEach(n => { const s = document.createElement('span'); s.textContent = pad3(n); nums.appendChild(s); });
        $('[data-b="txt"]', caja).textContent = d.publico
          ? 'Tu nombre ya vive en este muro, junto a todas las personas que eligieron estar. Gracias por ser parte.'
          : 'Elegiste no mostrar tu nombre, pero tu luz ya está en la montaña, junto a todas las personas que eligieron estar.';
        $('#bienvenidaShare').addEventListener('click', () => window.BaraxHistoria && BaraxHistoria.compartir({ ...d, encendida: true }));
        caja.hidden = false;
        loadMuro.huella = null; loadMuro();
      }
    } catch (e) { console.warn('bienvenida', e); }
    // Baja al muro cuando termina la intro
    const bajar = () => {
      const g = $('#gratitud');
      scrollTo({ top: g.getBoundingClientRect().top + scrollY - 20, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    if (document.body.classList.contains('is-ready')) bajar();
    else new MutationObserver((_, o) => { if (document.body.classList.contains('is-ready')) { o.disconnect(); setTimeout(bajar, 250); } })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  loadConfig();
  loadStats();
  loadMuro();
  bienvenida();
  setInterval(() => { if (!document.hidden) loadStats(); }, 20000);
  setInterval(() => { if (!document.hidden) loadMuro(); }, 90000);
})();
