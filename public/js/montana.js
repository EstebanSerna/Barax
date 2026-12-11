/* ═══════════════════════════════════════════════
   La montaña: 1000 luces, una por cada número.
   Cada luz dorada es una boleta confirmada.
   ═══════════════════════════════════════════════ */
(function () {
  const canvas = document.getElementById('montana');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOTAL = 1000;

  // PRNG con semilla: cada número vive siempre en la misma casa de la montaña.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(1000);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  let W = 0, H = 0, DPR = 1, portrait = false;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  let visible = true;
  let progreso = 0, progresoVis = 0; // 0–1: boletas confirmadas / total

  // ── Luces ──
  const lights = [];
  for (let i = 0; i < TOTAL; i++) {
    lights.push({
      t: Math.pow(rnd(), 0.85),         // posición horizontal (0–1)
      u: 0.03 + Math.pow(rnd(), 0.9) * 0.97, // profundidad entre la cresta y el fondo
      size: 0.6 + rnd() * 0.9,
      phase: rnd() * Math.PI * 2,
      speed: 0.6 + rnd() * 1.4,
      state: 0,         // 0 libre · 1 en verificación · 2 encendida
      on: 0,            // brillo actual 0–1
      igniteAt: 0,
      flare: 0,
    });
  }

  const stars = Array.from({ length: 160 }, () => ({ x: rnd(), y: rnd(), r: rnd() * 1.1 + 0.2, p: rnd() * 6.28, s: 0.3 + rnd() }));

  // Cabinas del metrocable
  const cabins = [0, 0.33, 0.66];

  // ── Crestas de las montañas ──
  function ridgeFront(t) {
    const n = 0.025 * Math.sin(t * 9 + 1.3) + 0.012 * Math.sin(t * 23 + 0.4) + 0.006 * Math.sin(t * 61);
    return portrait
      ? H * (0.27 - 0.14 * smooth(0, 1, t) + n)
      : H * (0.82 - 0.5 * smooth(0.08, 0.95, t) + n);
  }
  function ridgeMid(t) {
    const n = 0.03 * Math.sin(t * 6 + 2.1) + 0.015 * Math.sin(t * 17 + 1);
    return portrait ? H * (0.19 - 0.05 * t + n) : H * (0.5 - 0.12 * Math.sin(t * 2.4 + 0.3) + n);
  }
  function ridgeBack(t) {
    const n = 0.02 * Math.sin(t * 4 + 0.7) + 0.01 * Math.sin(t * 13);
    return portrait ? H * (0.13 + n) : H * (0.4 - 0.06 * Math.sin(t * 3.1 + 1.2) + n);
  }
  const lightsBottom = () => (portrait ? H * 0.6 : H * 1.0);

  // ── Sprites de brillo pre-renderizados ──
  function sprite(color, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, 'rgba(255,255,240,1)');
    gr.addColorStop(0.12, color.replace('A', '0.95'));
    gr.addColorStop(0.35, color.replace('A', '0.28'));
    gr.addColorStop(1, color.replace('A', '0'));
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }
  const GOLD = sprite('rgba(255,196,90,A)', 64);
  const EMBER = sprite('rgba(255,118,60,A)', 64);

  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    portrait = W / H < 0.85;
  }

  function ridgePath(fn, ox, oy) {
    ctx.beginPath();
    ctx.moveTo(-40, H + 10);
    for (let x = -40; x <= W + 40; x += 8) ctx.lineTo(x + ox, fn(x / W) + oy);
    ctx.lineTo(W + 40, H + 10);
    ctx.closePath();
  }

  function draw(now) {
    const time = now / 1000;
    mx += (tmx - mx) * 0.05;
    my += (tmy - my) * 0.05;

    // Cielo
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#07060f');
    sky.addColorStop(0.55, '#110c26');
    sky.addColorStop(1, '#2a1630');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Resplandor del valle
    const glow = ctx.createRadialGradient(W * 0.62, H * 0.95, 0, W * 0.62, H * 0.95, Math.max(W, H) * 0.7);
    glow.addColorStop(0, 'rgba(255,140,60,0.20)');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Estrellas
    for (const s of stars) {
      const y = s.y * H * 0.55;
      const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
      ctx.fillStyle = `rgba(244,236,223,${a * 0.7})`;
      ctx.beginPath();
      ctx.arc(s.x * W - mx * 4, y - my * 3, s.r, 0, 6.283);
      ctx.fill();
    }

    // Montañas lejanas
    ridgePath(ridgeBack, -mx * 8, -my * 4);
    ctx.fillStyle = '#1a1433';
    ctx.fill();
    ridgePath(ridgeMid, -mx * 16, -my * 7);
    const mid = ctx.createLinearGradient(0, H * 0.3, 0, H);
    mid.addColorStop(0, '#15102a');
    mid.addColorStop(1, '#0d0a1c');
    ctx.fillStyle = mid;
    ctx.fill();

    // Metrocable
    const ox = -mx * 22, oy = -my * 10;
    const ax = W * (portrait ? 0.05 : 0.12) + ox, ay = ridgeFront(portrait ? 0.05 : 0.12) + 30 + oy;
    const bx = W * (portrait ? 0.92 : 0.86) + ox, by = ridgeMid(portrait ? 0.92 : 0.86) + 8 + oy;
    const cx = (ax + bx) / 2, cy = Math.max(ay, by) + H * 0.05;
    ctx.strokeStyle = 'rgba(244,236,223,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.stroke();
    for (let i = 0; i < cabins.length; i++) {
      const k = reduceMotion ? cabins[i] : (cabins[i] + time * 0.012) % 1;
      const x = (1 - k) * (1 - k) * ax + 2 * (1 - k) * k * cx + k * k * bx;
      const y = (1 - k) * (1 - k) * ay + 2 * (1 - k) * k * cy + k * k * by;
      ctx.fillStyle = 'rgba(244,236,223,0.18)';
      ctx.fillRect(x - 0.5, y, 1, 5);
      ctx.fillStyle = '#2b2346';
      ctx.fillRect(x - 5, y + 5, 10, 7);
      ctx.fillStyle = 'rgba(255,200,97,0.85)';
      ctx.fillRect(x - 3.5, y + 6.5, 7, 2.5);
    }

    // Montaña principal
    ridgePath(ridgeFront, ox, oy);
    const front = ctx.createLinearGradient(0, H * 0.2, 0, H);
    front.addColorStop(0, '#100c22');
    front.addColorStop(1, '#07060f');
    ctx.fillStyle = front;
    ctx.fill();

    // Luces
    const bottom = lightsBottom();
    for (let i = 0; i < TOTAL; i++) {
      const L = lights[i];
      const rx = L.t * W;
      const top = ridgeFront(L.t);
      const x = rx + ox;
      const y = top + 6 + L.u * (bottom - top - 6) + oy;
      if (portrait && L.u > 0.95) continue;

      if (L.state === 2) {
        const target = now >= L.igniteAt ? 1 : 0;
        L.on += (target - L.on) * 0.06;
      } else {
        L.on += (0 - L.on) * 0.08;
      }
      if (L.flare > 0) L.flare *= 0.97;

      // Punto base de cada casa
      ctx.fillStyle = 'rgba(190,180,230,0.16)';
      ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);

      if (L.state === 1) {
        const p = 0.35 + 0.35 * Math.sin(time * 2 * L.speed + L.phase);
        const s = 10 * L.size;
        ctx.globalAlpha = p;
        ctx.drawImage(EMBER, x - s / 2, y - s / 2, s, s);
        ctx.globalAlpha = 1;
      }
      if (L.on > 0.01) {
        const tw = reduceMotion ? 1 : 0.78 + 0.22 * Math.sin(time * L.speed + L.phase);
        const s = (13 + L.flare * 60) * L.size;
        ctx.globalAlpha = Math.min(1, L.on * tw + L.flare);
        ctx.drawImage(GOLD, x - s / 2, y - s / 2, s, s);
        ctx.globalAlpha = 1;
      }
    }

    // ── La cancha: sus reflectores se encienden con la meta ──
    progresoVis += (progreso - progresoVis) * 0.02;
    const ct = portrait ? 0.7 : 0.6;
    const cu = portrait ? 0.06 : 0.42;
    const cTop = ridgeFront(ct);
    const ccx = ct * W + ox;
    const ccy = cTop + 6 + cu * (bottom - cTop - 6) + oy;
    const fw = Math.min(W * (portrait ? 0.26 : 0.12), 190), fh = fw * 0.42, sk = fw * 0.16;
    const P = [[ccx - fw / 2 + sk, ccy - fh / 2], [ccx + fw / 2 - sk, ccy - fh / 2], [ccx + fw / 2, ccy + fh / 2], [ccx - fw / 2, ccy + fh / 2]];
    const pv = progresoVis;
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    // Halo de luz sobre la cancha
    if (pv > 0.01) {
      const hg = ctx.createRadialGradient(ccx, ccy, 0, ccx, ccy, fw * 1.3);
      hg.addColorStop(0, `rgba(255,236,190,${0.32 * pv})`);
      hg.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(ccx - fw * 1.4, ccy - fw * 1.4, fw * 2.8, fw * 2.8);
    }
    ctx.beginPath(); P.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
    ctx.fillStyle = '#0b1016'; ctx.fill();
    const grass = ctx.createLinearGradient(0, ccy - fh / 2, 0, ccy + fh / 2);
    grass.addColorStop(0, `rgba(60,150,90,${0.12 + 0.55 * pv})`);
    grass.addColorStop(1, `rgba(40,120,75,${0.18 + 0.6 * pv})`);
    ctx.fillStyle = grass; ctx.fill();
    ctx.strokeStyle = `rgba(244,240,225,${0.22 + 0.6 * pv})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Línea central, círculo y áreas
    const m1 = lerp(P[0], P[1], 0.5), m2 = lerp(P[3], P[2], 0.5);
    ctx.beginPath(); ctx.moveTo(m1[0], m1[1]); ctx.lineTo(m2[0], m2[1]); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(ccx, ccy, fh * 0.22, fh * 0.16, 0, 0, 6.283); ctx.stroke();
    for (const lado of [0, 1]) {
      const a = lerp(lado ? P[1] : P[0], lado ? P[2] : P[3], 0.3);
      const b = lerp(lado ? P[1] : P[0], lado ? P[2] : P[3], 0.7);
      const dx = (lado ? -1 : 1) * fw * 0.1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + dx, a[1]); ctx.lineTo(b[0] + dx, b[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // Torres de iluminación
    const torres = [lerp(P[0], P[3], -0.15), lerp(P[1], P[2], -0.15), [P[3][0] - 6, P[3][1] + 4], [P[2][0] + 6, P[2][1] + 4]];
    torres.forEach((tq, i) => {
      const alto = fh * (i < 2 ? 0.9 : 1.1);
      ctx.strokeStyle = 'rgba(200,195,220,0.35)';
      ctx.beginPath(); ctx.moveTo(tq[0], tq[1]); ctx.lineTo(tq[0], tq[1] - alto); ctx.stroke();
      // Cada torre se prende a su ritmo: 25 %, 50 %, 75 % y 100 % de la meta
      const umbral = (i + 1) / 4;
      const k = Math.min(1, Math.max(0, (pv - (umbral - 0.25)) / 0.25));
      ctx.fillStyle = k > 0.02 ? `rgba(255,250,230,${0.4 + 0.6 * k})` : 'rgba(120,115,140,0.6)';
      ctx.fillRect(tq[0] - 3, tq[1] - alto - 2, 6, 3);
      if (k > 0.02) {
        const s2 = (18 + 34 * k) * (portrait ? 1 : 1.1);
        ctx.globalAlpha = 0.5 + 0.5 * k;
        ctx.drawImage(GOLD, tq[0] - s2 / 2, tq[1] - alto - s2 / 2, s2, s2);
        ctx.globalAlpha = 1;
      }
    });
  }

  let rafId = 0;
  function loop(now) {
    if (visible) draw(now);
    rafId = requestAnimationFrame(loop);
  }

  // ── API pública ──
  let first = true;
  window.Montana = {
    /** mapa: cadena de 1000 caracteres ('0' libre, '1' verificación, '2' encendida) */
    setMapa(mapa) {
      const now = performance.now();
      for (let i = 0; i < TOTAL; i++) {
        const st = Number(mapa[i] || 0);
        const L = lights[i];
        if (st === 2 && L.state !== 2) {
          L.igniteAt = first ? now + 500 + Math.random() * 2600 : now + Math.random() * 400;
          if (!first) L.flare = 1;
        }
        L.state = st;
      }
      let on = 0;
      for (let i = 0; i < TOTAL; i++) if (lights[i].state === 2) on++;
      progreso = on / TOTAL;
      first = false;
    },
    /** Hace destellar números concretos (por ejemplo, los que alguien acaba de tomar). */
    flare(numeros) {
      for (const n of numeros) if (lights[n]) lights[n].flare = 1;
    },
  };

  resize();
  addEventListener('resize', resize, { passive: true });
  addEventListener('pointermove', e => {
    tmx = (e.clientX / innerWidth - 0.5) * 2;
    tmy = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  rafId = requestAnimationFrame(loop);
})();
