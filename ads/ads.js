// Ads & videos page animations:
//  - split-text reveal: the headline's words slide up out of a mask, one after another (award-site style)
//  - big text zoom: the hero headline grows and fades as you scroll past it (Apple style)
//  - scroll-in: headings, cards and answers fade and rise into place as they come into view (Apple style)
//  - spotlight cards: a soft glow follows the pointer across the "What we make" cards (Linear style)
//  - magnetic buttons: buttons lean towards the mouse (award-site style, mouse only)
//  - card stacking: the "How it works" cards pin and stack, the ones underneath easing back (award-site style)
(() => {
  "use strict";
  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduce) return;
  const root = document.documentElement;
  root.classList.add("anim");

  // -- split-text reveal ----------------------------------------------------------------------
  const h1 = document.querySelector(".ads-hero h1");
  if (h1) {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement("span"); w.className = "w";
            const wi = document.createElement("span"); wi.className = "wi"; wi.textContent = part;
            wi.style.setProperty("--i", i++);
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(h1);
    h1.style.setProperty("--n", i);
    h1.classList.add("split");
  }

  // -- big text zoom ---------------------------------------------------------------------------
  const hero = document.querySelector(".ads-hero");
  const heroIn = hero && hero.querySelector(".ads-hero-in > div");
  // -- card stacking ---------------------------------------------------------------------------
  const cards = [...document.querySelectorAll(".how li")];

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (heroIn) {
        const h = hero.offsetHeight;
        const p = Math.min(1, Math.max(0, scrollY / (h * 0.75)));
        heroIn.style.transform = `scale(${1 + p * 0.22})`;
        heroIn.style.opacity = String(Math.max(0, 1 - p * 1.15));
      }
      // each card eases back and dims as the next one slides over it
      for (let k = 0; k < cards.length - 1; k++) {
        const a = cards[k].getBoundingClientRect(), b = cards[k + 1].getBoundingClientRect();
        const cover = Math.min(1, Math.max(0, 1 - (b.top - a.top) / Math.max(1, a.height)));
        cards[k].style.transform = `scale(${1 - cover * 0.06})`;
        cards[k].style.filter = `brightness(${1 - cover * 0.08})`;
      }
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // -- scroll-in -------------------------------------------------------------------------------
  const groups = [
    ".block h2", ".block .sub", ".make-card", ".size", ".faq-list details",
    ".cta h2", ".cta p", ".cta .hero-cta",
  ];
  const els = [];
  groups.forEach((sel) => document.querySelectorAll(sel).forEach((el, k) => {
    el.classList.add("rv");
    el.style.setProperty("--d", (k % 6) * 90 + "ms");
    els.push(el);
  }));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((list) => list.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  } else els.forEach((el) => el.classList.add("in"));

  // -- spotlight cards -------------------------------------------------------------------------
  const grid = document.querySelector(".make-grid");
  if (grid) {
    const make = [...grid.querySelectorAll(".make-card")];
    const aim = (x, y) => make.forEach((c) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", x - r.left + "px");
      c.style.setProperty("--my", y - r.top + "px");
    });
    grid.addEventListener("pointermove", (e) => aim(e.clientX, e.clientY));
    grid.addEventListener("pointerenter", () => grid.classList.add("lit"));
    grid.addEventListener("pointerleave", () => grid.classList.remove("lit"));
    // touch: light up where the finger lands, then fade
    let off = 0;
    grid.addEventListener("touchstart", (e) => {
      const t = e.touches[0]; aim(t.clientX, t.clientY);
      grid.classList.add("lit"); clearTimeout(off);
      off = setTimeout(() => grid.classList.remove("lit"), 900);
    }, { passive: true });
  }

  // -- magnetic buttons ------------------------------------------------------------------------
  let fine = false;
  try { fine = matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) {}
  if (fine) {
    document.querySelectorAll(".ads-hero .pill, .cta .pill").forEach((b) => {
      b.classList.add("mag");
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        b.style.transform = `translate(${dx * 0.28}px, ${dy * 0.38}px)`;
      });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
  }
})();
