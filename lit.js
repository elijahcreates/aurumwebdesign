// Scroll-lit text from jitter.video (Awwwards Site of the Day): the sentence starts pale grey and each
// word turns dark in order as the sentence scrolls up the screen.
(() => {
  "use strict";
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduce) return;
  document.querySelectorAll(".lit").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(" ");
    const spans = [...el.querySelectorAll(".w")];
    const update = () => {
      const r = el.getBoundingClientRect(), vh = innerHeight;
      // 0 when the sentence's top reaches 85% down the screen, 1 when it reaches 45%
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.4)));
      const n = Math.round(p * spans.length);
      spans.forEach((s, i) => s.classList.toggle("on", i < n));
    };
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
  });
})();
