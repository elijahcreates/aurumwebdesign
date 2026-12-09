// A ribbon of fine glowing strings (written from scratch) for the closing call to action.
// Each string is a smooth curve; together they form a band that twists through a narrow
// pinch and fans out wide: warm peach on the left, hot magenta at the twist, electric
// violet across the wide fan on the right. A slow swell moves the whole band and a fine shiver runs along every string.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.strings");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  const N = 110;            // strings
  const SEG = 90;          // points along each string
  // colour along the band: [position 0..1, r, g, b]: peach, then magenta at the twist, then violet
  const STOPS = [[0, 255, 160, 120], [0.22, 255, 140, 108], [0.36, 255, 110, 170], [0.46, 236, 80, 250], [0.6, 190, 80, 255], [0.8, 128, 92, 255], [1, 96, 76, 250]];
  const colAt = (u) => {
    for (let i = 1; i < STOPS.length; i++) if (u <= STOPS[i][0]) {
      const a = STOPS[i - 1], b = STOPS[i], k = (u - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
    const l = STOPS[STOPS.length - 1]; return [l[1], l[2], l[3]];
  };

  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    draw(last);
  };

  const cs = new Float32Array(SEG + 1), xs = new Float32Array(SEG + 1), ys = new Float32Array(SEG + 1), zs = new Float32Array(SEG + 1);
  let last = 0;
  // the band's width along its length: the left side about 70% wider than before, both ends flaring out,
  // and the twist (below) still narrowing it to a pinch in the middle
  // narrow on the left, opening into a wide fan on the right
  const env = (u, rise) => 0.2 + 0.85 * rise + 0.1 * Math.exp(-u / 0.12);
  function draw(t) {
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const narrow = W < 700;
    const amp = H * (narrow ? 0.26 : 0.38);           // half-width of the band where it is widest
    const lw = Math.max(0.7, Math.min(1.2, W / 1300));
    // a soft blue glow around the ribbon, for depth: the band's outline, filled faintly and blurred
    const cxs = [], top = [], bot = [];
    for (let k = 0; k <= SEG; k += 2) {
      const u = k / SEG, x = -0.05 * W + u * 1.1 * W;
      const rise = 1 / (1 + Math.exp(-(u - 0.55) * 6));
      const cy = H * (0.6 - 0.16 * rise - 0.07 * Math.exp(-(((u - 0.26) / 0.16) ** 2))) + H * 0.03 * Math.sin(u * 4.2 - t * 0.35) + H * 0.018 * Math.sin(u * 7.1 + t * 0.23);
      const ph = (u - 0.42) * 2.6 + 1.5708 + 0.22 * Math.sin(t * 0.18) + 0.2 * Math.sin(u * 2.3 - t * 0.27);
      const hw = Math.abs(amp * env(u, rise) * (0.9 * Math.cos(ph) + 0.1)) + 3;
      cxs.push(x); top.push(cy - hw); bot.push(cy + hw);
    }
    const gg = ctx.createLinearGradient(0, 0, W, 0);
    gg.addColorStop(0, "rgba(255,140,108,0)"); gg.addColorStop(0.3, "rgba(255,120,160,0.06)"); gg.addColorStop(0.45, "rgba(230,80,250,0.10)");
    gg.addColorStop(0.8, "rgba(120,90,255,0.06)"); gg.addColorStop(1, "rgba(120,90,255,0)");
    ctx.save();
    ctx.fillStyle = gg; ctx.shadowColor = "rgba(210,80,255,0.4)"; ctx.shadowBlur = Math.max(18, H * 0.06);
    ctx.beginPath(); ctx.moveTo(cxs[0], top[0]);
    for (let k = 1; k < cxs.length; k++) ctx.lineTo(cxs[k], top[k]);
    for (let k = cxs.length - 1; k >= 0; k--) ctx.lineTo(cxs[k], bot[k]);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    for (let i = 0; i < N; i++) {
      const s = (i / (N - 1)) * 2 - 1;                  // place across the band, -1..1
      for (let k = 0; k <= SEG; k++) {
        const u = k / SEG;
        const x = -0.05 * W + u * 1.1 * W;
        // the band's centre: low on the left, rising to the right, with a slow swell
        const rise = 1 / (1 + Math.exp(-(u - 0.55) * 6));
        const cy = H * (0.6 - 0.16 * rise - 0.07 * Math.exp(-(((u - 0.26) / 0.16) ** 2))) + H * 0.03 * Math.sin(u * 4.2 - t * 0.35) + H * 0.018 * Math.sin(u * 7.1 + t * 0.23);
        // the twist: the band turns about its centre line, narrowing to a pinch and opening again
        const ph = (u - 0.42) * 2.6 + 1.5708 + 0.22 * Math.sin(t * 0.18) + 0.2 * Math.sin(u * 2.3 - t * 0.27);
        const wid = amp * env(u, rise) * (0.9 * Math.cos(ph) + 0.1);   // never fully edge-on
        // a fine shiver travelling along each string
        const q = 1.3 * Math.sin(u * 38 - t * 3.1 + i * 0.37) * Math.sin(u * Math.PI) + 0.8 * Math.sin(u * 23 + t * 2.2 + i * 0.9) * Math.sin(u * Math.PI);
        xs[k] = x; ys[k] = cy + s * wid + q; zs[k] = Math.sin(ph) * s; cs[k] = Math.abs(0.9 * Math.cos(ph) + 0.1);
      }
      // colour stops along the string: brighter where the band faces us and in the middle of the band
      const g = ctx.createLinearGradient(xs[0], 0, xs[SEG], 0);
      for (let k = 0; k <= SEG; k += 10) {
        const u = k / SEG, c = colAt(Math.min(1, Math.max(0, u + 0.06 * s * Math.min(1, u * 2))));
        const face = 0.55 + 0.45 * zs[k];
        const edge = Math.min(1, u / 0.14, (1 - u) / 0.1);
        const a = (0.3 + 0.65 * face) * edge * edge * (0.35 + 0.65 * Math.min(1, cs[k] * 3)) * (0.7 + 0.3 * (1 - Math.abs(s)));
        g.addColorStop(u, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`);
      }
      ctx.strokeStyle = g; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(xs[0], ys[0]);
      for (let k = 1; k < SEG; k++) { const mx = (xs[k] + xs[k + 1]) / 2, my = (ys[k] + ys[k + 1]) / 2; ctx.quadraticCurveTo(xs[k], ys[k], mx, my); }
      ctx.lineTo(xs[SEG], ys[SEG]);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  window.__strings = { draw };

  resize();
  addEventListener("resize", resize);
  if (reduce || window.__stringsManual) return;
  let visible = true;
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
  let prev = null, clock = 8;
  const loop = (now) => {
    if (visible && !document.hidden) { if (prev !== null) clock += Math.min(now - prev, 100) / 1000; draw(clock); prev = now; }
    else prev = null;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
