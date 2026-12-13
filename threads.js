// Process section: as you scroll through the tall, pinned section, the active dot steps from
// Discover to Launch (each step's colour is set in styles.css).
(() => {
  "use strict";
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
