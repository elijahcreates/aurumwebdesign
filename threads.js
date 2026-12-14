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
    const [x0, y0] = centre(items[from]), [x1, y1] = centre(items[to]);
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1;
    const dur = 520 + Math.min(300, d * 0.6);
    // the stretch of line under the dot fills with its colour in step with the hop, reaching the next
    // dot just as it lands; going back, it empties behind the dot the same way
    list.style.setProperty("--fill-dur", (reduce ? 0 : dur) + "ms");
    items.forEach((li, i) => li.classList.toggle("done", i < to));
    if (reduce || !hop.animate) { items[from].classList.remove("on"); items[to].classList.add("on"); return; }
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
    land();
    hop.style.display = "block";
    flying = true;
    const a = hop.animate(frames, { duration: dur, easing: "cubic-bezier(.45,0,.4,1)" });
    a.onfinish = a.oncancel = () => {
      hop.style.display = "none";
      items[cur].classList.add("on");
      if (cur === items.length - 1) takeOff();
      flying = false;
    };
  }


  // -- the rocket's flight ----------------------------------------------------------------------
  // from Launch it climbs, curls back over the timeline towards Design, loops down past the button
  // and swoops off the right edge, nose along its path, trailing a fading blue-cyan-ice exhaust
  const pin = sec.querySelector(".proc-pin");
  const rocket = sec.querySelector(".rocket");
  const NS = "http://www.w3.org/2000/svg";
  let trail = null, flight = null, trailAnims = [], flightTimer = 0;
  function land() {
    clearTimeout(flightTimer);
    if (flight) { flight.cancel(); flight = null; }
    trailAnims.forEach((a) => a.cancel()); trailAnims = [];
    if (trail) { trail.remove(); trail = null; }
  }
  function takeOff() {
    land();
    if (reduce || !rocket || !pin || !rocket.animate) return;
    flightTimer = setTimeout(fly, 700);   // after the rumble on the pad
  }
  function fly() {
    const P = pin.getBoundingClientRect(), W = P.width, H = P.height;
    const rel = (r) => [r.left + r.width / 2 - P.left, r.top + r.height / 2 - P.top];
    const [sx, sy] = rel(rocket.getBoundingClientRect());
    const dot = items[1].getBoundingClientRect(), [dx, dy] = [dot.left - P.left + 5, dot.top - P.top + 9];
    const btn = sec.querySelector(".proc-cta a");
    const by = btn ? rel(btn.getBoundingClientRect())[1] : sy + H * 0.2;
    const wide = W > 860;
    const pts = wide ? [                   // straight up from the pad, a wide loop back over the headline,
      [sx, sy],                            // down past Design, round under the button, then up and away
      [sx, sy - H * 0.12],                 // off the top-right corner
      [sx - W * 0.05, sy - H * 0.27],
      [(sx + dx) / 2, Math.max(40, sy - H * 0.37)],
      [dx - W * 0.07, sy - H * 0.16],
      [dx - W * 0.09, (sy + by) / 2],
      [dx + W * 0.04, by + H * 0.1],
      [(dx + sx) / 2 + W * 0.05, by + H * 0.06],
      [sx + W * 0.1, sy - H * 0.05],
      [W + 260, -260],
    ] : (() => {                           // the timeline runs down the page: up, one loop-the-loop,
      const cx = W * 0.56, cy = sy - H * 0.16, r = Math.min(W * 0.17, H * 0.09);   // then off the top-right
      return [
        [sx, sy],
        [sx, sy - H * 0.08],
        [cx - r * 0.8, cy + r * 0.2],
        [cx - r * 0.2, cy - r],
        [cx + r, cy - r * 0.1],
        [cx + r * 0.2, cy + r],
        [cx - r, cy + r * 0.1],
        [cx - r * 0.3, cy - r * 0.9],
        [W * 0.86, cy - H * 0.16],
        [W + 260, -260],
      ];
    })();
    // smooth curve through the points (Catmull-Rom), sampled finely
    const P2 = [pts[0], ...pts, pts[pts.length - 1]], path = [];
    for (let i = 1; i < P2.length - 2; i++) {
      const [a, b, c, d] = [P2[i - 1], P2[i], P2[i + 1], P2[i + 2]];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        path.push([0, 1].map((n) => 0.5 * ((2 * b[n]) + (-a[n] + c[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (-a[n] + 3 * b[n] - 3 * c[n] + d[n]) * t3)));
      }
    }
    path.push(pts[pts.length - 1]);
    const len = [0];
    for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const L = len[len.length - 1];
    // keep the heading continuous: atan2 wraps at ±180°, which would spin the rocket a full turn in one frame
    let prev = 0;
    const frames = path.map((p, i) => {
      const q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
      let ang = i ? Math.atan2(q[1] - o[1], q[0] - o[0]) * 180 / Math.PI + 90 : 0;
      ang -= 360 * Math.round((ang - prev) / 360);
      prev = ang;
      return { transform: `translate(${p[0] - sx}px, ${p[1] - sy}px) rotate(${ang}deg)`, offset: len[i] / L };
    });
    const timing = { duration: wide ? 3800 : 3000, easing: "cubic-bezier(.4,0,.75,.6)", fill: "forwards" };
    // the exhaust: three strokes along the same path, only their last stretch showing, so the tail
    // runs electric blue at the rocket into cyan and then ice blue before it fades out
    trail = document.createElementNS(NS, "svg");
    trail.setAttribute("class", "trail");
    trail.setAttribute("aria-hidden", "true");
    trail.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const d = "M" + path.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
    [["#E4F5FF", 12, 300, 0.8], ["#65D7FF", 7, 190, 0.85], ["#4285FF", 3.5, 90, 1]].forEach(([c, w, tail, op]) => {
      const s = document.createElementNS(NS, "path");
      s.setAttribute("d", d);
      s.setAttribute("stroke", c);
      s.setAttribute("stroke-width", w);
      s.setAttribute("stroke-opacity", op);
      s.setAttribute("stroke-dasharray", `${tail} ${L + tail + 10}`);
      trail.appendChild(s);
      trailAnims.push(s.animate([{ strokeDashoffset: tail }, { strokeDashoffset: tail - L }], timing));
    });
    pin.insertBefore(trail, pin.firstChild);
    flight = rocket.animate(frames, timing);
  }

  // -- holding the section still -------------------------------------------------------------
  const usable = () => innerHeight >= 560;
  let ty = null, wAcc = 0, wIdle = 0, wDone = false;
  let locked = false, release = false, lastTop = sec.getBoundingClientRect().top, bypass = 0, lastMove = 0;
  const secTop = () => sec.getBoundingClientRect().top + scrollY;
  const settle = () => window.scrollTo({ top: secTop(), behavior: "instant" });
  // while held, the page itself stops scrolling: this kills a fast flick's momentum at once, so the
  // flick and the snap back to the section don't fight each other and shake the page
  const hold = (on) => document.documentElement.classList.toggle("proc-held", on);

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
        locked = true; release = false; hold(true);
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

  // the chat assistant scrolls and takes typing on its own, so nothing in it steps the dot
  const inChat = (e) => !!(e.target && e.target.closest && e.target.closest(".chat"));

  // touch: while held, the finger doesn't move the page; a swipe moves the dot
  addEventListener("touchstart", (e) => { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!locked || inChat(e)) return;
    e.preventDefault();
    if (ty === null) return;
    const dy = ty - e.touches[0].clientY;
    if (Math.abs(dy) > 36) { advance(dy > 0 ? 1 : -1); ty = null; }
  }, { passive: false });
  const letGo = () => { if (release) { locked = false; release = false; hold(false); } };
  addEventListener("touchend", () => { ty = null; letGo(); }, { passive: true });

  // wheel and trackpad: one stage per gesture (a gesture ends after a short pause)
  addEventListener("wheel", (e) => {
    if (!locked || inChat(e)) return;
    e.preventDefault();
    clearTimeout(wIdle);
    wIdle = setTimeout(() => { wAcc = 0; wDone = false; letGo(); }, 220);
    if (wDone) return;
    wAcc += e.deltaY;
    if (Math.abs(wAcc) > 40) { wDone = true; advance(wAcc > 0 ? 1 : -1); }
  }, { passive: false });

  // keyboard: arrows, page keys and space also step while held
  addEventListener("keydown", (e) => {
    if (!locked || inChat(e)) return;
    const k = e.key;
    if (["ArrowDown", "PageDown", " "].includes(k)) { e.preventDefault(); advance(1); }
    else if (["ArrowUp", "PageUp"].includes(k)) { e.preventDefault(); advance(-1); }
  });
  addEventListener("keyup", () => letGo());

  // menu links and buttons that jump to a section pass straight through
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) { bypass = Date.now() + 2500; locked = false; release = false; hold(false); }
  });
})();
