/* ═══════════════════════════════════════════════
   La cancha: un solo dibujo, usado en la montaña del inicio
   y en la zona donde se compran las boletas.
   Sus 4 reflectores se encienden al 25 %, 50 %, 75 % y 100 % de la meta.
   ═══════════════════════════════════════════════ */
(function () {
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  // Brillo de cada reflector (0–1) según el progreso: cada uno se prende en su cuarto de la meta
  function brilloTorre(i, pv) {
    const desde = i / 4;
    return Math.min(1, Math.max(0, (pv - desde) / 0.25));
  }

  /**
   * o: { cx, cy, w, progreso (0–1), tiempo (s), conos (bool), glow (canvas sprite) }
   */
  function dibujar(ctx, o) {
    const { cx, cy, w: fw, progreso: pv } = o;
    const t = o.tiempo || 0;
    const fh = fw * 0.42, sk = fw * 0.16;
    const P = [[cx - fw / 2 + sk, cy - fh / 2], [cx + fw / 2 - sk, cy - fh / 2], [cx + fw / 2, cy + fh / 2], [cx - fw / 2, cy + fh / 2]];
    const camino = () => { ctx.beginPath(); P.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); };
    const torres = [lerp(P[0], P[3], -0.15), lerp(P[1], P[2], -0.15), [P[3][0] - fw * 0.035, P[3][1] + fh * 0.08], [P[2][0] + fw * 0.035, P[2][1] + fh * 0.08]];
    const altos = torres.map((_, i) => fh * (i < 2 ? 0.9 : 1.1));
    const k = torres.map((_, i) => brilloTorre(i, pv));

    // Halo general
    if (pv > 0.01) {
      const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, fw * 1.3);
      hg.addColorStop(0, `rgba(255,236,190,${0.32 * pv})`);
      hg.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(cx - fw * 1.4, cy - fw * 1.4, fw * 2.8, fw * 2.8);
    }

    // Césped con franjas
    camino();
    ctx.fillStyle = '#0b1016'; ctx.fill();
    ctx.save();
    camino(); ctx.clip();
    const franjas = 8;
    for (let i = 0; i < franjas; i++) {
      const a = lerp(P[0], P[1], i / franjas), b = lerp(P[0], P[1], (i + 1) / franjas);
      const c = lerp(P[3], P[2], (i + 1) / franjas), d = lerp(P[3], P[2], i / franjas);
      const base = i % 2 ? 0.5 : 0.6;
      ctx.fillStyle = `rgba(${i % 2 ? 46 : 58},${i % 2 ? 128 : 150},${i % 2 ? 78 : 90},${0.14 + base * pv})`;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
    }
    // Charcos de luz de cada reflector sobre el césped
    if (o.conos) {
      torres.forEach((tq, i) => {
        if (k[i] < 0.02) return;
        const destino = lerp(tq, [cx, cy], 0.75);
        const g = ctx.createRadialGradient(destino[0], destino[1], 0, destino[0], destino[1], fw * 0.45);
        g.addColorStop(0, `rgba(255,245,215,${0.28 * k[i]})`);
        g.addColorStop(1, 'rgba(255,245,215,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - fw, cy - fh, fw * 2, fh * 2);
      });
    }
    ctx.restore();

    // Líneas
    ctx.strokeStyle = `rgba(244,240,225,${0.22 + 0.6 * pv})`;
    ctx.lineWidth = Math.max(1, fw / 190);
    camino(); ctx.stroke();
    const m1 = lerp(P[0], P[1], 0.5), m2 = lerp(P[3], P[2], 0.5);
    ctx.beginPath(); ctx.moveTo(m1[0], m1[1]); ctx.lineTo(m2[0], m2[1]); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, fh * 0.22, fh * 0.16, 0, 0, 6.283); ctx.stroke();
    for (const lado of [0, 1]) {
      const a = lerp(lado ? P[1] : P[0], lado ? P[2] : P[3], 0.3);
      const b = lerp(lado ? P[1] : P[0], lado ? P[2] : P[3], 0.7);
      const dx = (lado ? -1 : 1) * fw * 0.1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + dx, a[1]); ctx.lineTo(b[0] + dx, b[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      // Portería
      const g1 = lerp(lado ? P[1] : P[0], lado ? P[2] : P[3], 0.42), g2 = lerp(lado ? P[1] : P[0], lado ? P[2] : P[3], 0.58);
      const gx = (lado ? 1 : -1) * fw * 0.025;
      ctx.beginPath(); ctx.moveTo(g1[0], g1[1]); ctx.lineTo(g1[0] + gx, g1[1]); ctx.lineTo(g2[0] + gx, g2[1]); ctx.lineTo(g2[0], g2[1]); ctx.stroke();
    }

    // Conos de luz (solo en la versión grande)
    if (o.conos) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      torres.forEach((tq, i) => {
        if (k[i] < 0.02) return;
        const top = [tq[0], tq[1] - altos[i]];
        const destino = lerp(tq, [cx, cy], 0.75);
        const parpadeo = 0.92 + 0.08 * Math.sin(t * 7 + i * 2);
        const g = ctx.createLinearGradient(top[0], top[1], destino[0], destino[1]);
        g.addColorStop(0, `rgba(255,240,200,${0.38 * k[i] * parpadeo})`);
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g;
        const ancho = fw * 0.28;
        ctx.beginPath();
        ctx.moveTo(top[0] - 2, top[1]);
        ctx.lineTo(destino[0] - ancho / 2, destino[1]);
        ctx.lineTo(destino[0] + ancho / 2, destino[1]);
        ctx.lineTo(top[0] + 2, top[1]);
        ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    }

    // Torres y reflectores
    torres.forEach((tq, i) => {
      const alto = altos[i];
      ctx.strokeStyle = 'rgba(200,195,220,0.35)';
      ctx.lineWidth = Math.max(1, fw / 220);
      ctx.beginPath(); ctx.moveTo(tq[0], tq[1]); ctx.lineTo(tq[0], tq[1] - alto); ctx.stroke();
      const lw = Math.max(6, fw * 0.035), lh = Math.max(3, fw * 0.016);
      ctx.fillStyle = k[i] > 0.02 ? `rgba(255,250,230,${0.4 + 0.6 * k[i]})` : 'rgba(120,115,140,0.6)';
      ctx.fillRect(tq[0] - lw / 2, tq[1] - alto - lh, lw, lh);
      if (k[i] > 0.02 && o.glow) {
        const s = (18 + 34 * k[i]) * Math.max(1, fw / 170);
        ctx.globalAlpha = 0.5 + 0.5 * k[i];
        ctx.drawImage(o.glow, tq[0] - s / 2, tq[1] - alto - s / 2, s, s);
        ctx.globalAlpha = 1;
      }
    });
  }

  window.Cancha = { dibujar, brilloTorre };

  // ── La cancha hoy: la misma cancha, en grande, junto a la compra ──
  const caja = document.getElementById('canchaHoy');
  if (!caja) return;
  const cv = caja.querySelector('canvas'), txt = caja.querySelector('.cancha-hoy__txt');
  const c = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const glow = (() => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,250,230,1)'); r.addColorStop(0.25, 'rgba(255,214,140,0.65)'); r.addColorStop(1, 'rgba(255,196,90,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return s;
  })();
  let W = 0, H = 0, prog = 0, progVis = 0, visible = false, raf = 0;
  const estrellas = Array.from({ length: 40 }, () => [Math.random(), Math.random() * 0.45, Math.random() * 6.28]);

  function medir() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function pintar(now) {
    const t = now / 1000;
    progVis += (prog - progVis) * (reduce ? 1 : 0.04);
    c.clearRect(0, 0, W, H);
    for (const [x, y, p] of estrellas) {
      c.fillStyle = `rgba(255,255,255,${0.15 + 0.25 * (0.5 + 0.5 * Math.sin(t + p))})`;
      c.fillRect(x * W, y * H * 1.4, 1.2, 1.2);
    }
    // Encaje completo: torres arriba (≈1.4 alto de cancha) y base abajo (≈0.6)
    const top = txt.offsetHeight, m = 30, fh = Math.min((H - top - 2 * m) / 2, W * 0.8 * 0.42);
    dibujar(c, { cx: W / 2, cy: top + m + 1.4 * fh, w: fh / 0.42, progreso: progVis, tiempo: reduce ? 0 : t, conos: true, glow });
  }
  function bucle(now) {
    pintar(now);
    raf = visible && !reduce ? requestAnimationFrame(bucle) : 0;
  }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { medir(); raf = requestAnimationFrame(bucle); }
  }).observe(caja);
  addEventListener('resize', () => { if (W) { medir(); pintar(performance.now()); } }, { passive: true });

  document.addEventListener('barax:stats', ({ detail: s }) => {
    prog = s.total ? s.aprobadas / s.total : 0;
    const total = s.total || 1000;
    const encendidos = [0, 1, 2, 3].filter(i => brilloTorre(i, prog) >= 1).length;
    caja.querySelector('[data-ch="encendidos"]').textContent = `${encendidos} de 4`;
    const falta = caja.querySelector('[data-ch="falta"]');
    if (encendidos >= 4) {
      falta.textContent = 'La cancha está encendida. Gracias por cada luz.';
    } else {
      const siguiente = Math.ceil(total * (encendidos + 1) / 4) - s.aprobadas;
      const n = siguiente.toLocaleString('es-CO');
      falta.innerHTML = `Faltan <b>${n}</b> ${siguiente === 1 ? 'boleta' : 'boletas'} para encender el ${['primero', 'segundo', 'tercero', 'último'][encendidos]}.`;
    }
    if (visible && !raf) { if (!W) medir(); raf = requestAnimationFrame(bucle); }
    else if (reduce && W) pintar(performance.now());
  });
})();
