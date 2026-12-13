// Process section: as you scroll through the tall, pinned section, the active dot hops in an arc
// from Discover to Design to Develop to Launch (each step's colour is set in styles.css).
(() => {
  "use strict";
  const sec = document.getElementById("process");
  const list = sec && sec.querySelector(".steps");
  const items = list ? list.querySelectorAll("li") : [];
  if (!items.length) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  // the travelling dot
  const hop = document.createElement("span");
  hop.className = "hop";
  hop.setAttribute("aria-hidden", "true");
  list.appendChild(hop);

  // centre of a step's dot, relative to the list
  const centre = (li) => [li.offsetLeft + 5, li.offsetTop + 9];
  const colour = (li) => getComputedStyle(li).getPropertyValue("--on").trim();

  let cur = 0, flying = false;

  function jump(to) {
    const from = cur;
    cur = to;
    if (reduce || !hop.animate) { items[from].classList.remove("on"); items[to].classList.add("on"); return; }
    const [x0, y0] = centre(items[from]), [x1, y1] = centre(items[to]);
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1;
    // arc: over the line when it runs across, out to the right when it runs down the page
    const across = Math.abs(dx) > Math.abs(dy);
    const lift = Math.min(across ? 70 : 60, d * 0.45);
    const nx = across ? 0 : (dy > 0 ? 1 : -1) * 1, ny = across ? -1 : 0;
    const c0 = colour(items[from]), c1 = colour(items[to]);
    const frames = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16, b = 4 * t * (1 - t) * lift;
      const x = x0 + dx * t + (across ? 0 : Math.abs(nx) * b), y = y0 + dy * t + ny * b;
      frames.push({ transform: `translate(${x - 5}px, ${y - 5}px) scale(${1 + 0.25 * Math.sin(Math.PI * t)})`,
                    backgroundColor: t < 0.5 ? c0 : c1, offset: t });
    }
    items[from].classList.remove("on");
    hop.style.display = "block";
    flying = true;
    const a = hop.animate(frames, { duration: 520 + Math.min(300, d * 0.6), easing: "cubic-bezier(.45,0,.4,1)" });
    a.onfinish = a.oncancel = () => {
      hop.style.display = "none";
      items[cur].classList.add("on");
      flying = false;
      step();   // catch up if the reader kept scrolling during the hop
    };
  }

  function step() {
    if (flying) return;
    const r = sec.getBoundingClientRect(), vh = window.innerHeight;
    const run = r.height - vh;
    const p = run > 40 ? -r.top / run : (vh * 0.6 - r.top) / r.height;
    const i = Math.max(0, Math.min(items.length - 1, Math.floor(Math.max(0, Math.min(0.999, p)) * items.length)));
    if (i !== cur) jump(i);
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

  addEventListener("scroll", () => { hold(); step(); }, { passive: true });
  addEventListener("resize", step);
  step();
})();
