// Process: the stage cards pin and stack as you scroll (position: sticky in styles.css);
// each card eases back and dims as the next one slides over it.
(() => {
  "use strict";
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  const cards = [...document.querySelectorAll("#process .stack li")];
  if (reduce || cards.length < 2) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    for (let k = 0; k < cards.length - 1; k++) {
      const a = cards[k].getBoundingClientRect(), b = cards[k + 1].getBoundingClientRect();
      const cover = Math.min(1, Math.max(0, 1 - (b.top - a.top) / Math.max(1, a.height)));
      cards[k].style.transform = `scale(${1 - cover * 0.06})`;
      cards[k].style.filter = `brightness(${1 - cover * 0.08})`;
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  update();
})();
