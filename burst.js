// Starburst (written from scratch): fine lines fan out from one point at the bottom, each
// with a small dot travelling outward along it, over a warm glow that cools to blue.
// Drawn with a 2D canvas into <canvas class="burst">.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.burst");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  // a fixed pseudo-random sequence, so the burst looks the same on every visit
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const N = 190;
  const rays = [];
  for (let i = 0; i < N; i++) {
    const side = rnd() * 2 - 1;                      // -1 left .. 1 right
    const a = Math.PI / 2 + Math.sign(side) * (Math.PI / 2 - 0.1) * Math.pow(Math.abs(side), 1.15);
    const flat = Math.abs(Math.cos(a));              // 0 upright .. 1 sideways
    rays.push({
      a,
      len: 0.4 + 0.6 * Math.sqrt(rnd()),                      // share of the envelope
      w: 0.35 + 0.65 * rnd(),                        // line strength
      dot: 0.25 + 0.75 * rnd(),                      // where the dot starts along the line
      sp: 0.018 + 0.03 * rnd(),                      // dot speed, share of the line per second
      big: rnd() < 0.35,
      flat,
    });
  }

  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw(last);
  };

  // colour of a ray's tip: deep indigo when it lies flat, lighter blue-violet when it stands upright
  const rayCol = (f, a) => {
    const r = Math.round(90 - 45 * f), g = Math.round(115 - 80 * f), b = Math.round(240 - 5 * f);
    return `rgba(${r},${g},${b},${a})`;
  };

  let last = 0;
  function draw(t) {
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const ox = W / 2, oy = H;
    const rx = W * (W < 700 ? 0.62 : 0.46), ry = Math.min(H * 0.92, Math.max(rx * 0.9, H * 0.55));   // phones: taller fan   // envelope of the fan

    // glow: peach at the source, through pink to violet and lavender, then fading out
    ctx.save();
    ctx.translate(ox, oy); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.06);
    g.addColorStop(0, "rgba(246,162,110,0.95)");
    g.addColorStop(0.3, "rgba(240,140,160,0.8)");
    g.addColorStop(0.55, "rgba(200,160,246,0.8)");
    g.addColorStop(0.8, "rgba(214,190,248,0.45)");
    g.addColorStop(1, "rgba(226,208,250,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-rx * 1.2, -rx * 1.2, rx * 2.4, rx * 1.2);
    ctx.restore();

    ctx.lineCap = "round";
    for (const p of rays) {
      const ex = ox + Math.cos(p.a) * rx * p.len, ey = oy - Math.sin(p.a) * ry * p.len;
      const gr = ctx.createLinearGradient(ox, oy, ex, ey);
      gr.addColorStop(0, "rgba(245,150,95,0)");
      gr.addColorStop(0.35, `rgba(238,128,130,${(0.16 * p.w).toFixed(3)})`);   // warm near the source
      gr.addColorStop(1, rayCol(p.flat, 0.45 * p.w));
      ctx.strokeStyle = gr;
      ctx.lineWidth = 0.5 + 0.4 * p.w;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
      if (p.big) { ctx.fillStyle = rayCol(p.flat, 0.5 + 0.5 * p.w); ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, Math.PI * 2); ctx.fill(); }

      // the dot travels outward and fades in and out at either end of its trip
      const u = (p.dot + t * p.sp) % 1;
      const s = 0.3 + 0.7 * u;
      const fade = Math.min(1, u / 0.15) * Math.min(1, (1 - u) / 0.1);
      const dx = ox + (ex - ox) * s, dy = oy + (ey - oy) * s;
      ctx.fillStyle = rayCol(p.flat, (0.55 + 0.45 * p.w) * fade);
      ctx.beginPath(); ctx.arc(dx, dy, p.big ? 1.9 : 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  resize();
  addEventListener("resize", resize);
  if (reduce) return;
  let visible = false;
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
  else visible = true;
  const start = performance.now();
  const loop = (now) => {
    if (visible && !document.hidden) draw((now - start) / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
