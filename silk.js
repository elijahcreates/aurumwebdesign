// Still "silk burst" behind the FAQ section: a pale blue/periwinkle haze crossed by
// fans of very thin threads that sweep out from near the centre, plus a few soft sparkles.
// Drawn once on a 2D canvas (and again on resize), so it costs nothing while scrolling.
(function () {
  const canvas = document.querySelector("canvas.silk");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // small seeded random so the picture is the same on every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  function glow(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.55, `rgba(${rgb},${a * 0.45})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // One fan of threads. Every thread starts near (cx, cy), leaves at an angle inside
  // [a0, a1] and bends by `curl` as it travels from r0 to r1. Brightness swells in the
  // middle of the fan and fades at its sides, so each fan reads as a sheet of silk.
  function fan(o, W, H, S) {
    const n = o.n;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const a = o.a0 + (o.a1 - o.a0) * f + (rnd() - 0.5) * 0.004;
      const env = Math.pow(Math.sin(Math.PI * f), o.soft || 0.8);
      const r0 = o.r0 * S * (0.85 + rnd() * 0.3);
      const r1 = o.r1 * S * (0.75 + rnd() * 0.35);
      const curl = o.curl * (0.9 + rnd() * 0.2);
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const t = k / 40;
        const r = r0 + (r1 - r0) * t;
        const ang = a + curl * t * t;
        const x = o.cx * W + Math.cos(ang) * r;
        const y = o.cy * H + Math.sin(ang) * r * (o.squash || 1);
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      const dark = rnd() < (o.darkMix || 0.3);
      const alpha = env * (o.alpha || 0.1) * (0.3 + rnd() * 0.7);
      ctx.strokeStyle = dark ? `rgba(${o.shade || "90,110,220"},${alpha * 0.55})` : `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = (0.35 + rnd() * 0.7) * (o.lw || 1) * dpr;
      ctx.stroke();
    }
  }

  // the soft body of a sheet: the area between its two outer threads, brightest a little
  // way out from the heart and fading towards the tip
  function sheet(o, W, H, S) {
    const pts = (a, rev) => {
      const out = [];
      for (let k = 0; k <= 40; k++) {
        const t = rev ? 1 - k / 40 : k / 40;
        const r = (o.r0 + (o.r1 - o.r0) * t) * S;
        const ang = a + o.curl * t * t;
        out.push([o.cx * W + Math.cos(ang) * r, o.cy * H + Math.sin(ang) * r]);
      }
      return out;
    };
    const p = pts(o.a0, false).concat(pts(o.a1, true));
    const g = ctx.createRadialGradient(o.cx * W, o.cy * H, o.r0 * S, o.cx * W, o.cy * H, o.r1 * S);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.25, `rgba(255,255,255,${o.fill})`);
    g.addColorStop(0.6, `rgba(255,255,255,${o.fill * 0.6})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.save();
    ctx.filter = `blur(${6 * dpr}px)`;
    ctx.fillStyle = g;
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  let dpr = 1;
  function draw() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = (canvas.width = Math.round(box.width * dpr));
    const H = (canvas.height = Math.round(box.height * dpr));
    const S = Math.max(W, H * 1.6);
    seed = 7;

    const CX = 0.53, CY = 0.57; // heart of the burst

    // base: soft periwinkle grey
    ctx.fillStyle = "#c4cdf2";
    ctx.fillRect(0, 0, W, H);

    // colour haze
    glow(W * 0.1, H * 0.25, S * 0.3, "196,206,242", 0.9);     // grey-lavender, left
    glow(W * 0.42, H * 0.64, S * 0.36, "140,200,250", 0.95);  // sky blue, left of centre
    glow(W * 0.8, H * 0.5, S * 0.32, "104,126,246", 1);   // periwinkle, right
    glow(W * 0.62, H * 0.3, S * 0.18, "160,150,246", 0.5);    // violet, upper middle
    glow(W * 0.06, H * 0.95, S * 0.22, "182,156,238", 0.75);  // lilac, lower left
    glow(W * 0.9, H * 0.95, S * 0.2, "120,168,246", 0.6);     // blue, lower right
    glow(W * 0.98, H * -0.05, S * 0.3, "244,242,236", 0.95);  // near-white, top right
    glow(W * CX, H * CY, S * 0.12, "214,232,255", 0.5);       // light heart

    // threads: big translucent sheets with fibres, all curling the same way (a slow pinwheel)
    const fans = [
      // tall sheet rising from the heart to the top middle
      { a0: -1.95, a1: -1.35, r0: 0.1, r1: 0.62, curl: 0.42, n: 520, alpha: 0.16, fill: 0.16 },
      // sheet to the upper right
      { a0: -0.95, a1: -0.4, r0: 0.1, r1: 0.6, curl: 0.4, n: 440, alpha: 0.14, fill: 0.12 },
      // sheet to the right, sweeping down
      { a0: -0.15, a1: 0.35, r0: 0.1, r1: 0.6, curl: 0.4, n: 400, alpha: 0.13, fill: 0.1 },
      // lower right burst
      { a0: 0.6, a1: 1.35, r0: 0.08, r1: 0.62, curl: 0.25, n: 460, alpha: 0.15, fill: 0.08, soft: 0.6 },
      // lower left burst
      { a0: 1.75, a1: 2.55, r0: 0.08, r1: 0.65, curl: 0.25, n: 480, alpha: 0.16, fill: 0.09, soft: 0.6 },
      // long sheet to the left
      { a0: 2.8, a1: 3.4, r0: 0.1, r1: 0.65, curl: 0.35, n: 440, alpha: 0.14, fill: 0.12 },
      // sheet to the upper left
      { a0: 3.65, a1: 4.15, r0: 0.12, r1: 0.6, curl: 0.4, n: 360, alpha: 0.11, fill: 0.08 },
      // fine all-round threads so every direction has a few
      { a0: -Math.PI, a1: Math.PI, r0: 0.06, r1: 0.8, curl: 0.3, n: 1100, alpha: 0.07, soft: 0.01, lw: 0.8 },
      // crisp bright edges on the big sheets
      { a0: -1.4, a1: -1.34, r0: 0.1, r1: 0.6, curl: 0.42, n: 40, alpha: 0.26, soft: 0.3, darkMix: 0 },
      { a0: 3.33, a1: 3.4, r0: 0.1, r1: 0.62, curl: 0.35, n: 34, alpha: 0.22, soft: 0.3, darkMix: 0 },
    ];
    for (const o of fans) { o.cx = CX; o.cy = CY; if (o.fill) sheet(o, W, H, S); fan(o, W, H, S); }

    // soft white sparkles
    const dots = [[0.34, 0.1, 3], [0.51, 0.52, 5], [0.24, 0.39, 1.4], [0.53, 0.78, 2.6], [0.43, 0.88, 1.6], [0.66, 0.74, 1.8], [0.68, 0.52, 1.4], [0.72, 0.88, 1.2]];
    for (const [x, y, r] of dots) {
      const px = x * W, py = y * H, rr = r * dpr;
      const g = ctx.createRadialGradient(px, py, 0, px, py, rr * 3);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.3, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rr * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // redraw when the section changes size (window resize, a question opening)
  let w0 = 0, h0 = 0, t;
  const check = () => {
    const b = canvas.getBoundingClientRect();
    if (Math.abs(b.width - w0) < 1 && Math.abs(b.height - h0) < 1) return;
    w0 = b.width; h0 = b.height;
    draw();
  };
  check();
  if ("ResizeObserver" in window) new ResizeObserver(() => { clearTimeout(t); t = setTimeout(check, 60); }).observe(canvas);
  else window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(check, 150); });
})();
