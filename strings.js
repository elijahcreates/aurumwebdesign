// A ribbon of fine glowing strings (written from scratch) for the closing call to action.
// Each string is a smooth curve; together they form a band that twists through a narrow
// pinch and fans out again, warm orange on the left, pink in the middle, violet on the
// right. A slow swell moves the whole band and a fine shiver runs along every string.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.strings");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  const N = 120;           // strings
  const SEG = 100;         // points along each string
  const sig = (v) => 1 / (1 + Math.exp(-v));
  const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const PEACH = [250, 168, 140], PINK = [236, 90, 235], VIOLET = [150, 78, 255], DEEP = [110, 70, 230];

  let W = 0, H = 0, dpr = 1, TOP = 0;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    // the band lives below the text, as in the reference
    const txt = canvas.parentElement.querySelector('.cta-in');
    const cr = canvas.getBoundingClientRect();
    TOP = txt ? txt.getBoundingClientRect().bottom - cr.top - (W < 700 ? 10 : 30) : 0;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    draw(last);
  };

  // the band's two edges, traced from the reference: [x, y] as fractions of the section.
  // E1 carries the peach strands (over the top on the left, along the bottom on the right),
  // E2 the violet ones (fanned below on the left, rising high on the right); they cross at the pinch.
  const E1 = [[0.0, 0.54], [0.12, 0.47], [0.25, 0.44], [0.42, 0.47], [0.6, 0.55], [0.8, 0.65], [1.0, 0.71]];
  const E2 = [[0.0, 0.56], [0.12, 0.63], [0.27, 0.69], [0.42, 0.47], [0.6, 0.25], [0.8, 0.09], [1.0, 0.05]];
  const curve = (P, x) => {   // Catmull-Rom through the points
    let k = 0; while (k < P.length - 2 && x > P[k + 1][0]) k++;
    const p0 = P[Math.max(0, k - 1)][1], p1 = P[k][1], p2 = P[k + 1][1], p3 = P[Math.min(P.length - 1, k + 2)][1];
    const s = (x - P[k][0]) / (P[k + 1][0] - P[k][0]);
    return p1 + 0.5 * s * (p2 - p0 + s * (2 * p0 - 5 * p1 + 4 * p2 - p3 + s * (3 * (p1 - p2) + p3 - p0)));
  };
  const xs = new Float32Array(SEG + 1), ys = new Float32Array(SEG + 1);
  let last = 0;
  function draw(t) {
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const narrow = W < 700;
    const sq = 1;                      // phones get a slimmer band
    const lw = Math.max(0.7, Math.min(1.15, W / 1300));
    // the pinch drifts slowly and the band breathes
    const px = 0.5 + 0.02 * Math.sin(t * 0.21);   // the pinch sits in the middle, under the buttons
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1);                            // 0 on the peach edge, 1 on the violet edge
      for (let k = 0; k <= SEG; k++) {
        const u = k / SEG;
        // remap so the pinch sits at px
        const v = u < px ? u * 0.42 / px : 0.42 + (u - px) * 0.58 / (1 - px);
        const swell = 0.025 * Math.sin(u * 3.4 - t * 0.33) + 0.012 * Math.sin(u * 6.1 + t * 0.24);
        const a = curve(E1, v), b = curve(E2, v), m = (a + b) / 2;
        const breathe = 1 + 0.08 * Math.sin(t * 0.27 + u * 2.2);
        const y = 0.5 + (m - 0.5) * sq + (f - 0.5) * (b - a) * sq * breathe + swell;
        // a fine shiver travelling along each string
        const q = (1.2 * Math.sin(u * 36 - t * 3.0 + i * 0.41) + 0.7 * Math.sin(u * 21 + t * 2.1 + i * 0.83)) * Math.sin(u * Math.PI);
        xs[k] = W * (0.03 + 0.94 * u); ys[k] = TOP + (H - TOP - 10) * (y - 0.02) / 0.74 + q;
      }
      const g = ctx.createLinearGradient(xs[0], 0, xs[SEG], 0);
      const pe = 1 - sm(0.12, 0.38, f);                 // peach strands near E1, violet beyond
      for (let k = 0; k <= SEG; k += 5) {
        const u = k / SEG;
        const pinch = Math.exp(-Math.pow((u - px) / 0.07, 2));
        let col = mixc(mixc(VIOLET, DEEP, sm(0.5, 1.0, u) * 0.6), PEACH, pe);
        col = mixc(col, PINK, 0.7 * pinch);
        const fade = sm(0.0, 0.16, u) * sm(1.0, 0.8, u);
        // the violet strands fade toward their outer edge, as in the reference
        let al = pe * 0.7 + (1 - pe) * (0.55 - 0.35 * f);
        al = al * fade * (1 - 0.35 * pinch) + 0.08 * pinch * fade;
              g.addColorStop(u, `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${Math.min(1, al).toFixed(3)})`);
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
