// A wave of fine glowing lines (written from scratch) for the closing call to action.
// Two families of hair-thin lines cross at a pinch a little left of centre: one runs from a
// narrow warm arch on the left into a wide violet fan rising to the right, the other spreads
// as a faint fan on the lower left and leaves the pinch as a thin rose strand heading down
// and to the right. Everything drifts very slowly, as if the band were turning in space.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas.strings");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  // the composition lives in a 1232 x 460 frame; tables are [x, value] in frame units
  const FW = 1232, FH = 460;
  // A: the warm arch on the left, carrying on through the pinch as a thin rose strand down-right
  const A_MID = [[0, 318], [150, 291], [300, 272], [420, 275], [530, 287], [620, 300], [720, 320], [840, 346], [960, 372], [1232, 420]];
  const A_HALF = [[0, 5], [150, 11], [300, 17], [420, 15], [530, 11], [640, 12], [760, 14], [900, 17], [1232, 20]];
  // B: a faint fan on the lower left that gathers at the pinch and opens into the wide violet fan
  const B_MID = [[0, 372], [150, 356], [280, 338], [400, 316], [480, 299], [530, 288], [620, 280], [720, 270], [820, 260], [920, 250], [1020, 243], [1232, 235]];
  const B_HALF = [[0, 68], [150, 64], [280, 54], [400, 34], [480, 18], [530, 11], [600, 30], [700, 80], [800, 122], [900, 152], [1000, 168], [1232, 180]];
  // colour along the frame for each family: [x, r, g, b]
  const A_COL = [[0, 255, 186, 152], [300, 255, 166, 160], [460, 252, 120, 205], [540, 245, 110, 225], [680, 255, 130, 185], [1232, 255, 150, 170]];
  const B_COL = [[0, 190, 100, 240], [350, 215, 92, 245], [520, 236, 86, 255], [650, 196, 84, 255], [850, 140, 80, 248], [1232, 110, 78, 236]];
  // overall strength along the frame (bright through the middle, melting away at both ends)
  const A_GAIN = [[0, 0], [60, 0.12], [220, 0.6], [400, 0.85], [540, 0.9], [700, 0.55], [880, 0.35], [1040, 0.12], [1150, 0], [1232, 0]];
  const B_GAIN = [[0, 0], [120, 0.08], [300, 0.28], [440, 0.45], [540, 0.8], [660, 0.95], [800, 0.7], [950, 0.42], [1100, 0.12], [1200, 0], [1232, 0]];

  // tables become smooth curves: linear interpolation at 2-unit steps, then blurred
  const STEP = 2, NS = FW / STEP + 1;
  const curve = (tab, c = 1, blur = 30) => {
    let v = new Float32Array(NS);
    for (let n = 0; n < NS; n++) {
      const x = n * STEP; let y = tab[tab.length - 1][c];
      if (x <= tab[0][0]) y = tab[0][c];
      else for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const a = tab[i - 1], b = tab[i]; y = a[c] + (b[c] - a[c]) * (x - a[0]) / (b[0] - a[0]); break; }
      v[n] = y;
    }
    for (let pass = 0; pass < 3; pass++) {
      const o = new Float32Array(NS);
      for (let n = 0; n < NS; n++) { let sum = 0, cnt = 0; for (let d = -blur; d <= blur; d++) { const m = Math.min(NS - 1, Math.max(0, n + d)); sum += v[m]; cnt++; } o[n] = sum / cnt; }
      v = o;
    }
    return v;
  };
  const at = (arr, x) => { const f = Math.min(NS - 1, Math.max(0, x / STEP)), i = Math.floor(f), k = f - i; return i >= NS - 1 ? arr[NS - 1] : arr[i] + (arr[i + 1] - arr[i]) * k; };
  const C = (tab) => [curve(tab, 1, 12), curve(tab, 2, 12), curve(tab, 3, 12)];
  const FAM = [
    { mid: curve(B_MID), half: curve(B_HALF), col: C(B_COL), gain: curve(B_GAIN, 1, 15), phase: 1.7, bright: 1.15, n: 72, twist: 70, spread: 10 },
    { mid: curve(A_MID), half: curve(A_HALF), col: C(A_COL), gain: curve(A_GAIN, 1, 15), phase: 0, bright: 1.0, n: 16, twist: 0, spread: 0 },
  ];

  const SEG = 140;  // points along each line
  let W = 0, H = 0, dpr = 1, last = 0;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    draw(last);
  };

  const xs = new Float32Array(SEG + 1), ys = new Float32Array(SEG + 1);
  function family(t, F, k, ox, oy, lw) {
    for (let i = 0; i < F.n; i++) {
      const s = (i / (F.n - 1)) * 2 - 1;
      for (let j = 0; j <= SEG; j++) {
        const fx = (j / SEG) * FW;
        const sway = 3 * Math.sin(fx * 0.0031 + t * 0.21 + F.phase) + 2 * Math.sin(fx * 0.0057 - t * 0.17 + F.phase * 2);
        const breathe = 1 + 0.05 * Math.sin(t * 0.13 + fx * 0.002 + F.phase);
        // lines swap sides through the pinch, so the band reads as a half twist
        // (each line crosses at a slightly different point, so the pinch is a soft knot, not a dot)
        const flip = F.twist ? Math.tanh((fx - 530 - F.spread * s - 10 * Math.sin(t * 0.11)) / F.twist) : 0.82 + 0.18 * Math.cos(fx * 0.006 - 0.6 + 0.2 * Math.sin(t * 0.1));
        const fy = at(F.mid, fx) + sway + s * at(F.half, fx) * breathe * flip;
        xs[j] = ox + fx * k; ys[j] = oy + fy * k;
      }
      const g = ctx.createLinearGradient(ox, 0, ox + FW * k, 0);
      const edge = 0.6 + 0.4 * (1 - Math.abs(s));
      for (let j = 0; j <= 16; j++) {
        const fx = (j / 16) * FW;
        const a = at(F.gain, fx) * edge * F.bright;
        g.addColorStop(j / 16, `rgba(${at(F.col[0], fx) | 0},${at(F.col[1], fx) | 0},${at(F.col[2], fx) | 0},${a.toFixed(3)})`);
      }
      ctx.strokeStyle = g; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(xs[0], ys[0]);
      for (let j = 1; j < SEG; j++) { const mx = (xs[j] + xs[j + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2; ctx.quadraticCurveTo(xs[j], ys[j], mx, my); }
      ctx.lineTo(xs[SEG], ys[SEG]);
      ctx.stroke();
    }
  }

  function draw(t) {
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // fit the frame to the width; on narrow screens zoom in around the pinch
    const k = Math.max(W / FW, 0.62);
    const ox = W / 2 - (W / FW >= 0.62 ? 616 : 560) * k, oy = H / 2 - 262 * k;
    const lw = Math.max(0.6, Math.min(1.1, k * 1.0));
    ctx.globalCompositeOperation = "lighter";
    // a soft glow where the lines gather at the pinch
    const gx = ox + 540 * k, gy = oy + 285 * k, gr = 260 * k;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
    glow.addColorStop(0, "rgba(220,80,255,0.12)"); glow.addColorStop(0.5, "rgba(170,70,255,0.05)"); glow.addColorStop(1, "rgba(120,60,255,0)");
    ctx.save(); ctx.translate(gx, gy); ctx.scale(1.8, 0.55);
    ctx.fillStyle = glow; ctx.fillRect(-gr, -gr, gr * 2, gr * 2);
    ctx.restore();
    for (const F of FAM) family(t, F, k, ox, oy, lw);
    ctx.globalCompositeOperation = "source-over";
  }
  window.__strings = { draw };

  resize();
  addEventListener("resize", resize);
  if (reduce || window.__stringsManual) return;
  let visible = true;
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
  let prev = null, clock = 0;
  const loop = (now) => {
    if (visible && !document.hidden) { if (prev !== null) clock += Math.min(now - prev, 100) / 1000; draw(clock); prev = now; }
    else prev = null;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
