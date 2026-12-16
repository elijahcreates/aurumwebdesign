// Scroll-in effect copied from crazycreative.design (Awwwards Site of the Day): each heading and card
// starts invisible, 30px low under perspective(1200px), and eases up into place as it enters the screen.
(() => {
  "use strict";
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  const els = document.querySelectorAll("[data-up]");
  if (reduce || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("up-on");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach((el) => io.observe(el));
})();
