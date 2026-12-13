// Process section: when the section fills the screen it holds still, and each swipe (or scroll of the
// wheel) makes the active dot hop in an arc to the next stage instead of moving the page; past Launch,
// or back above Discover, the page scrolls again (each stage's colour is set in styles.css).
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
    // the stretch of line behind the dot takes its colour; going back clears it again
    items.forEach((li, i) => li.classList.toggle("done", i < to));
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
    };
  }

  // -- holding the section still -------------------------------------------------------------
  const usable = () => innerHeight >= 560;
  let ty = null, wAcc = 0, wIdle = 0, wDone = false;
  let locked = false, release = false, lastTop = sec.getBoundingClientRect().top, bypass = 0, lastMove = 0;
  const secTop = () => sec.getBoundingClientRect().top + scrollY;
  const settle = () => window.scrollTo({ top: secTop(), behavior: "instant" });

  // one gesture moves one stage; past the last stage in that direction the page is released
  function advance(dir) {
    const now = Date.now();
    if (flying || now - lastMove < 450) return;
    const to = cur + dir;
    if (to < 0 || to > items.length - 1) { release = true; return; }
    lastMove = now;
    jump(to);
    // at the last stage in this direction, let go once this swipe is over (not during it)
    if ((dir > 0 && to === items.length - 1) || (dir < 0 && to === 0)) release = true;
  }

  addEventListener("scroll", () => {
    const top = sec.getBoundingClientRect().top;
    if (locked) { if (Math.abs(top) > 1) settle(); lastTop = 0; return; }
    if (usable() && Date.now() > bypass) {
      // arriving from above with stages still to go, or from below with stages to go back through
      const down = lastTop > 0 && top <= 0 && cur < items.length - 1;
      const up = lastTop < 0 && top >= 0 && cur > 0;
      const upFromRest = lastTop === 0 && top > 1 && cur > 0;      // swiping back up from Launch
      if (down || up || upFromRest) {
        locked = true; release = false;
        // the swipe that brought you here only brings you here (unless it was a swipe back up from rest)
        wDone = !upFromRest; ty = null; lastMove = upFromRest ? 0 : Date.now();
        settle();
        if (upFromRest) advance(-1);
        lastTop = 0;
        return;
      }
    }
    lastTop = Math.abs(top) <= 1 ? 0 : top;
  }, { passive: true });

  // touch: while held, the finger doesn't move the page; a swipe moves the dot
  addEventListener("touchstart", (e) => { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!locked) return;
    e.preventDefault();
    if (ty === null) return;
    const dy = ty - e.touches[0].clientY;
    if (Math.abs(dy) > 36) { advance(dy > 0 ? 1 : -1); ty = null; }
  }, { passive: false });
  const letGo = () => { if (release) { locked = false; release = false; } };
  addEventListener("touchend", () => { ty = null; letGo(); }, { passive: true });

  // wheel and trackpad: one stage per gesture (a gesture ends after a short pause)
  addEventListener("wheel", (e) => {
    if (!locked) return;
    e.preventDefault();
    clearTimeout(wIdle);
    wIdle = setTimeout(() => { wAcc = 0; wDone = false; letGo(); }, 220);
    if (wDone) return;
    wAcc += e.deltaY;
    if (Math.abs(wAcc) > 40) { wDone = true; advance(wAcc > 0 ? 1 : -1); }
  }, { passive: false });

  // keyboard: arrows, page keys and space also step while held
  addEventListener("keydown", (e) => {
    if (!locked) return;
    const k = e.key;
    if (["ArrowDown", "PageDown", " "].includes(k)) { e.preventDefault(); advance(1); }
    else if (["ArrowUp", "PageUp"].includes(k)) { e.preventDefault(); advance(-1); }
  });
  addEventListener("keyup", () => letGo());

  // menu links and buttons that jump to a section pass straight through
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) { bypass = Date.now() + 2500; locked = false; release = false; }
  });
})();
