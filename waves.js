// Still "thread ribbons" behind the Process section: two bundles of very thin lines, one
// across the top and one across the bottom, each twisting as it waves across the page and
// shading from orange to pink to violet. Drawn once (and again when the size changes).
(function () {
  const canvas = document.querySelector("canvas.waves");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // stops: [x 0..1, "r,g,b"] for the colour along the ribbon
  function gradient(W, stops, a) {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    for (const [x, c] of stops) g.addColorStop(x, `rgba(${c},${a})`);
    return g;
  }

  // One ribbon: `n` threads around a wavy centre line. The ribbon's width swells and pinches
  // along x (the twist), and each thread is phase-shifted a little so they fan apart.
  function ribbon(o, W, H, dpr) {
    const centre = (x) => o.y + o.amp * Math.sin(o.k * x + o.ph) + o.amp2 * Math.sin(o.k2 * x + o.ph2);
    const width = (x) => o.w * 1.3 * (0.18 + 0.82 * Math.abs(Math.cos(o.tk * x + o.tph)));
    ctx.lineWidth = 0.6 * dpr;
    for (let i = 0; i < o.n; i++) {
      const f = i / (o.n - 1) - 0.5;
      const edge = 1 - Math.pow(Math.abs(f) * 2, 3); // threads thin out at the ribbon's edges
      ctx.strokeStyle = gradient(W, o.stops, o.alpha * (0.35 + 0.65 * edge));
      ctx.beginPath();
      for (let px = -20; px <= 1020; px += 4) {
        const x = px / 1000;
        const y = centre(x + f * o.shift) + f * width(x) + f * o.lean * Math.sin(o.k * x + o.ph + 1.2);
        const X = x * W, Y = y * H;
        px === -20 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
      }
      ctx.stroke();
    }
  }

  function draw() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = (canvas.width = Math.round(box.width * dpr));
    const H = (canvas.height = Math.round(box.height * dpr));
    ctx.clearRect(0, 0, W, H);
    const tall = H / W > 1; // phones: keep the ribbons in the top and bottom strips
    const s = tall ? 0.45 : 1;

    const warm = [[0, "250,140,50"], [0.35, "248,160,90"], [0.6, "236,110,210"], [1, "170,90,246"]];
    const cool = [[0, "200,100,240"], [0.3, "232,96,200"], [0.6, "248,150,80"], [0.85, "246,170,120"], [1, "222,130,230"]];

    // top: two bundles that rise from the left, crest, and cross over towards the right
    ribbon({ y: 0.2 * s + (tall ? 0.02 : 0), amp: 0.14 * s, k: 4.2, ph: 2.2, amp2: 0.04 * s, k2: 9, ph2: 0.4,
             w: 0.2 * s, tk: 3.1, tph: 0.5, lean: 0.08 * s, shift: 0.06, n: 35, alpha: 0.61, stops: warm }, W, H, dpr);
    ribbon({ y: 0.16 * s + (tall ? 0.02 : 0), amp: 0.12 * s, k: 3.6, ph: 2.9, amp2: 0.05 * s, k2: 7, ph2: 2.1,
             w: 0.14 * s, tk: 2.6, tph: 1.9, lean: 0.06 * s, shift: 0.05, n: 25, alpha: 0.42, stops: warm }, W, H, dpr);
    // bottom: low on the left, a swell in the middle, rising off to the right
    const b = tall ? 1 - 0.2 * s : 0.85;
    ribbon({ y: b, amp: 0.08 * s, k: 4.6, ph: 0.6, amp2: 0.04 * s, k2: 8, ph2: 1.8,
             w: 0.16 * s, tk: 3.4, tph: 1.4, lean: 0.07 * s, shift: 0.06, n: 32, alpha: 0.57, stops: cool }, W, H, dpr);
    ribbon({ y: b + 0.02, amp: 0.07 * s, k: 3.9, ph: 1.7, amp2: 0.04 * s, k2: 6.5, ph2: 0.3,
             w: 0.12 * s, tk: 2.9, tph: 0.2, lean: 0.05 * s, shift: 0.05, n: 22, alpha: 0.38, stops: cool }, W, H, dpr);
  }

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
