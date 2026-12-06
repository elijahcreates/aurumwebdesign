// Flowing ribbon animation: wide twisting bands built from many fine strands,
// coloured from deep amber to bright gold, slowly sweeping across the hero.
(() => {
  "use strict";
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  const palettes = {
    light: [
      [[255, 214, 120], [242, 160, 61], [214, 104, 60], [150, 64, 120]],
      [[255, 236, 170], [236, 178, 72], [196, 120, 40], [120, 70, 40]],
      [[250, 190, 110], [230, 120, 80], [180, 70, 110], [96, 50, 140]],
    ],
  };

  function ribbonField(canvas, opts) {
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener("resize", resize);

    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const ramp = (stops, t) => {
      const n = stops.length - 1, i = Math.min(n - 1, Math.floor(t * n));
      return mix(stops[i], stops[i + 1], t * n - i);
    };

    // each ribbon: a path from lower-left to upper-right with a twisting width
    const ribbons = opts.ribbons;

    function draw(time) {
      ctx.clearRect(0, 0, W, H);
      const t = time / 1000;
      ribbons.forEach((r, ri) => {
        const steps = 90;
        // enough strands that neighbours overlap, so the band reads as solid silk with fine grain
        const strands = Math.max(40, Math.ceil(r.width * Math.min(W, 1400) / 1.7));
        const pal = palettes.light[r.pal];
        const pts = [];
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = W * (r.x0 + (r.x1 - r.x0) * u) + Math.sin(u * 3 + t * 0.25 + ri) * W * 0.035;
          const y = H * (r.y0 + (r.y1 - r.y0) * u) + Math.sin(u * 5.2 + t * 0.35 + ri * 2) * H * r.wave;
          // twist: width swings through zero so the band appears to fold over itself
          const tw = Math.cos(u * r.turns * Math.PI + t * r.speed + ri);
          const width = r.width * Math.min(W, 1400) * tw;
          pts.push([x, y, width, tw]);
        }
        // unit normals along the path, so the band's width runs across it
        const nrm = pts.map((p, s) => {
          const a = pts[Math.max(0, s - 1)], b = pts[Math.min(steps, s + 1)];
          const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
          return [-dy / l, dx / l];
        });
        for (let k = 0; k < strands; k++) {
          const f = k / (strands - 1) - 0.5;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const [x, y, w] = pts[s];
            const px = x + nrm[s][0] * w * f, py = y + nrm[s][1] * w * f;
            s ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          const g = ctx.createLinearGradient(W * r.x0, H * r.y0, W * r.x1, H * r.y1);
          for (let c = 0; c <= 4; c++) {
            const u = c / 4;
            // shading across the band: edges darker, centre brighter, changes as it twists
            const shade = 0.72 + 0.28 * Math.cos(f * Math.PI) * (0.6 + 0.4 * Math.abs(Math.cos(u * r.turns * Math.PI + t * r.speed + ri)));
            const col = ramp(pal, Math.min(1, Math.max(0, u * 0.85 + (f + 0.5) * 0.15)));
            g.addColorStop(u, `rgba(${(col[0] * shade) | 0},${(col[1] * shade) | 0},${(col[2] * shade) | 0},${opts.alpha})`);
          }
          ctx.strokeStyle = g;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      });
    }

    let visible = true, start = performance.now();
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
    const loop = (now) => {
      if (visible && !document.hidden) draw(reduce ? 4000 : now - start);
      if (!reduce) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    if (reduce) setTimeout(() => draw(4000), 50);
  }

})();
