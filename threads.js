// Process section background (written from scratch): two ribbons of very fine threads drawn on a
// canvas, an orange-to-blue one across the top right and a grey-to-blue one along the bottom.
// Drawn as vectors, so they stay sharp on every screen. Redrawn whenever the section resizes.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.threads");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const lerp = (a, b, t) => a + (b - a) * t;
  const bez = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  };

  // one ribbon: n threads, each a cubic curve; `at(s)` returns its four points (in units of width)
  // and `col(x)` the colour and opacity along the way
  function ribbon(W, H, n, at, col, toPx, lw) {
    const stops = 7;
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const [p0, p1, p2, p3] = at(s);
      const a = toPx(p0), b = toPx(p1), c = toPx(p2), d = toPx(p3);
      const g = ctx.createLinearGradient(a[0], 0, d[0], 0);
      for (let k = 0; k <= stops; k++) {
        const t = k / stops;
        g.addColorStop(t, col(lerp(p0[0], p3[0], t), s));
      }
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.bezierCurveTo(b[0], b[1], c[0], c[1], d[0], d[1]);
      ctx.stroke();
    }
  }

  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix = (c0, c1, t) => c0.map((v, i) => Math.round(lerp(v, c1[i], t)));

  function draw() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // positions follow the mockup: x as a share of the width, y as a share of a height unit that is
    // the section height on wide screens and capped on tall (phone / portrait) ones
    const V = Math.min(H, W * 0.75);
    const lw = 0.5;

    // top ribbon: a soft orange band comes in from the upper left, pinches, then fans out pale blue
    const top = (p) => [p[0] * W, p[1] * V];
    const ORANGE = [240, 116, 34], PALE = [188, 198, 222], LAV = [160, 176, 236];
    ribbon(W, H, W < 700 ? 80 : 130, (s) => [
      [0.16 + 0.04 * s, 0.05 + 0.05 * s],
      [0.46, 0.06 + 0.045 * s],
      [0.6, 0.26 - 0.02 * s],
      [1.03, 0.5 - 0.56 * s],
    ], (x, s) => {
      const a = smooth(0.18, 0.42, x) * (0.42 - 0.2 * smooth(0.62, 0.8, x));
      const c = mix(mix(ORANGE, PALE, smooth(0.56, 0.72, x)), LAV, smooth(0.75, 1, x) * (1 - s) * 0.7);
      return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
    }, top, lw);

    // bottom ribbon: pale grey threads sweep down from the left, gather low in the middle, rise blue to the right
    const bot = (p) => [p[0] * W, H - p[1] * V];
    const GREY = [182, 188, 200], BLUE = [84, 132, 232];
    ribbon(W, H, W < 700 ? 70 : 110, (s) => [
      [-0.03, 0.22 - 0.08 * s],
      [0.32, 0.13 - 0.06 * s],
      [0.62, -0.02 + 0.06 * s],
      [1.03, 0.12 + 0.1 * (1 - s)],
    ], (x, s) => {
      const a = (0.13 + 0.25 * smooth(0.6, 0.88, x)) * (0.5 + 0.5 * s);
      const c = mix(GREY, BLUE, smooth(0.6, 0.9, x));
      return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
    }, bot, lw);
  }

  draw();
  if ("ResizeObserver" in window) {
    let w = 0, h = 0;
    new ResizeObserver((e) => {
      const b = e[0].contentRect;
      if (Math.round(b.width) !== w || Math.round(b.height) !== h) { w = Math.round(b.width); h = Math.round(b.height); draw(); }
    }).observe(canvas);
  } else addEventListener("resize", draw);

  // pinned timeline: as you scroll through the tall section, the active dot steps along
  const sec = document.getElementById("process");
  const items = sec ? sec.querySelectorAll(".steps li") : [];
  if (sec && items.length) {
    let cur = 0;
    const step = () => {
      const r = sec.getBoundingClientRect(), vh = window.innerHeight;
      const run = r.height - vh;
      const p = run > 40 ? -r.top / run : (vh * 0.6 - r.top) / r.height;
      const i = Math.max(0, Math.min(items.length - 1, Math.floor(Math.max(0, Math.min(0.999, p)) * items.length)));
      if (i !== cur) { items[cur].classList.remove("on"); items[i].classList.add("on"); cur = i; }
    };
    addEventListener("scroll", step, { passive: true });
    addEventListener("resize", step);
    step();
  }
})();
