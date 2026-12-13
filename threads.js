// Process section: the section stays pinned while you scroll through it. A glowing pulse travels
// along the timeline, filling the line and lighting each stage as it arrives (each stage's colour is
// set in styles.css); when it reaches Launch, the little rocket lifts off.
(() => {
  "use strict";
  const sec = document.getElementById("process");
  const list = sec && sec.querySelector(".steps");
  const items = list ? list.querySelectorAll("li") : [];
  if (!items.length) return;

  const fill = document.createElement("span");
  fill.className = "fill";
  const pulse = document.createElement("span");
  pulse.className = "pulse";
  for (const el of [fill, pulse]) { el.setAttribute("aria-hidden", "true"); list.appendChild(el); }
  list.classList.add("live");

  // centre of each stage's dot, relative to the list, and whether the line runs across or down
  let c = [], across = true;
  const measure = () => {
    c = [...items].map((li) => [li.offsetLeft + 5, li.offsetTop + 9]);
    across = Math.abs(c[3][0] - c[0][0]) > Math.abs(c[3][1] - c[0][1]);
    const len = across ? c[3][0] - c[0][0] : c[3][1] - c[0][1];
    fill.style.left = c[0][0] - (across ? 0 : 1) + "px";
    fill.style.top = c[0][1] - (across ? 1 : 0) + "px";
    fill.style.backgroundSize = across ? `${len}px 100%` : `100% ${len}px`;
    fill.classList.toggle("down", !across);
  };
  const colours = () => [...items].map((li) => getComputedStyle(li).getPropertyValue("--on").trim());

  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  // the ball rests on a stage; when the stage changes it jumps there in an arc (over the line when
  // it runs across, out to the right when it runs down), and the line fills in behind it
  let shown = -1, flying = false;
  const place = (i) => { pulse.style.transform = `translate(${c[i][0] - 7}px, ${c[i][1] - 7}px)`; };
  const fillTo = (i) => {
    if (across) { fill.style.width = c[i][0] - c[0][0] + "px"; fill.style.height = ""; }
    else { fill.style.height = c[i][1] - c[0][1] + "px"; fill.style.width = ""; }
  };
  const light = (at) => items.forEach((li, i) => { li.classList.toggle("on", i <= at); li.classList.toggle("now", i === at); });

  function render(now) {
    if (flying) return;
    const r = sec.getBoundingClientRect(), vh = window.innerHeight;
    const run = r.height - vh;
    const p = run > 40 ? -r.top / run : (vh * 0.6 - r.top) / r.height;
    const at = Math.max(0, Math.min(3, Math.floor(Math.max(0, Math.min(0.999, p)) * 4)));
    const col = colours();
    if (now === true || shown < 0) {
      list.classList.add("still");
      place(at); fillTo(at); light(at); pulse.style.setProperty("--glow", col[at]); shown = at;
      requestAnimationFrame(() => requestAnimationFrame(() => list.classList.remove("still")));
      return;
    }
    if (at === shown) return;
    const from = shown;
    shown = at;
    if (at < from) light(at);           // going back: unlight straight away
    fillTo(at);
    if (reduce || !pulse.animate) { place(at); light(at); pulse.style.setProperty("--glow", col[at]); return; }
    const [x0, y0] = c[from], [x1, y1] = c[at];
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1;
    const lift = Math.min(across ? 70 : 60, d * 0.45);
    const frames = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16, bump = 4 * t * (1 - t) * lift;
      const x = x0 + dx * t + (across ? 0 : bump), y = y0 + dy * t - (across ? bump : 0);
      frames.push({ transform: `translate(${x - 7}px, ${y - 7}px) scale(${1 + 0.3 * Math.sin(Math.PI * t)})`, offset: t });
    }
    place(at);
    flying = true;
    setTimeout(() => pulse.style.setProperty("--glow", col[at]), 220);
    const anim = pulse.animate(frames, { duration: 560 + Math.min(300, d * 0.6), easing: "cubic-bezier(.45,0,.4,1)" });
    anim.onfinish = anim.oncancel = () => { light(at); flying = false; render(); };
  }

  // one swipe moves at most one step: a big fling that would carry past the section is held at the
  // next step's stop (the middle of its stretch of scroll), and the next swipe carries on from there
  const stops = () => {
    const top = sec.getBoundingClientRect().top + scrollY, run = sec.offsetHeight - innerHeight;
    return run > 40 ? [0, 1, 2, 3].map((k) => top + run * (k / 4 + 1 / 8)) : [];
  };
  let gStart = null, gStage = 0, idle = 0, bypass = 0, lastY = scrollY;
  const hold = () => {
    const y = scrollY, s = stops();
    clearTimeout(idle);
    idle = setTimeout(() => { gStart = null; }, 200);
    if (!s.length || Date.now() < bypass) { lastY = y; return; }
    if (gStart === null) {
      gStart = lastY;
      // stops already passed in the direction of travel
      gStage = y >= gStart ? s.filter((v) => v <= gStart + 2).length : s.filter((v) => v < gStart - 2).length;
    }
    lastY = y;
    let to = null;
    if (y > gStart && gStage < 4 && y > s[gStage] + 2) to = s[gStage];               // going down
    else if (y < gStart && gStage > 0 && y < s[gStage - 1] - 2) to = s[gStage - 1];  // going up
    if (to !== null) { window.scrollTo({ top: to, behavior: "instant" }); lastY = to; }
  };
  // menu links and buttons that jump to a section pass straight through
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) bypass = Date.now() + 2500;
  });

  addEventListener("scroll", () => { hold(); render(); }, { passive: true });
  addEventListener("resize", () => { measure(); render(true); });
  measure();
  render(true);
})();
