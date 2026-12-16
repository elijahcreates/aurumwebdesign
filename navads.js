// Ads button in the nav, animated like the Truus site (truus.co): the pink "new!" bubble pops in with an
// elastic bounce and pops again every few seconds; the button wiggles on hover (Truus wiggle: steps(1) yoyo).
(() => {
  "use strict";
  const btn = document.querySelector(".nav-ads");
  if (!btn) return;
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduce) return;
  const pill = btn.querySelector(".nav-ads-in"), tag = btn.querySelector(".nav-ads-new");
  const ease = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const pop = () => tag.animate([
    { transform: "scale(0) rotate(-30deg)", opacity: 0 },
    { transform: "scale(1.15) rotate(6deg)", opacity: 1, offset: 0.45 },
    { transform: "scale(0.94) rotate(-3deg)", offset: 0.7 },
    { transform: "scale(1) rotate(0deg)", opacity: 1 },
  ], { duration: 1100, easing: ease, fill: "both" });
  const jump = () => pill.animate([
    { transform: "translateY(0) rotate(0)" }, { transform: "translateY(-6px) rotate(-4deg)", offset: 0.3 },
    { transform: "translateY(0) rotate(3deg)", offset: 0.6 }, { transform: "translateY(-2px) rotate(-1deg)", offset: 0.8 },
    { transform: "translateY(0) rotate(0)" },
  ], { duration: 700, easing: "ease-out" });
  tag.style.opacity = "0";
  setTimeout(() => { pop(); jump(); }, 3600);
  setInterval(() => { if (!document.hidden && !btn.matches(":hover")) { pop(); jump(); } }, 6000);
  let wig = null;
  btn.addEventListener("mouseenter", () => {
    wig = pill.animate([{ transform: "rotate(4deg)" }, { transform: "rotate(-4deg)" }], { duration: 340, iterations: Infinity, easing: "steps(1, end)" });
  });
  btn.addEventListener("mouseleave", () => { if (wig) { wig.cancel(); wig = null; } });
})();
