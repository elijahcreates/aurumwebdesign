// Ads & videos page animations:
//  - split-text reveal: the headline's words slide up out of a mask, one after another (award-site style)
//  - big text zoom: the hero headline grows and fades as you scroll past it (Apple style)
//  - scroll-in: headings, cards and answers fade and rise into place as they come into view (Apple style)
//  - spotlight cards: a soft glow follows the pointer across the "What we make" cards (Linear style)
//  - magnetic buttons: buttons lean towards the mouse (award-site style, mouse only)
//  - stepper: "How it works" opens one step at a time with a progress line (stripe.com/atlas style)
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
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // -- scroll-in -------------------------------------------------------------------------------
  const groups = [
    ".block h2", ".block .sub", ".make-card", ".size", ".step", ".sfaq-list details",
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

// "How it works" stepper: one step open at a time. On wide screens it moves on by itself
// every ~4.7s while in view, with a progress line under the open step (as on stripe.com/atlas).
(() => {
  "use strict";
  const steps = [...document.querySelectorAll(".stepper .step")];
  if (!steps.length) return;
  let reduce = false, wide = () => false;
  try {
    reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mq = matchMedia("(min-width: 940px)"); wide = () => mq.matches;
  } catch (e) {}
  const DUR = 4700;
  let cur = 0, t0 = 0, seen = false, raf = 0;
  const show = (i) => {
    cur = i; t0 = performance.now();
    steps.forEach((s, k) => {
      s.open = k === i;
      s.classList.toggle("on", k === i && !reduce && wide());
      s.querySelector(".step-bar span").style.setProperty("--p", 0);
    });
  };
  steps.forEach((s, k) => s.querySelector("summary").addEventListener("click", (e) => {
    e.preventDefault();
    if (s.open && !wide()) { s.open = false; return; }
    show(k);
  }));
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (!seen || reduce || !wide()) { t0 = now; return; }
    const p = Math.min(1, (now - t0) / DUR);
    steps[cur].querySelector(".step-bar span").style.setProperty("--p", p);
    if (p >= 1) show((cur + 1) % steps.length);
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((l) => l.forEach((e) => { seen = e.isIntersecting; }), { threshold: 0.4 })
      .observe(steps[0].parentElement);
  } else seen = true;
  show(0);
  raf = requestAnimationFrame(tick);
})();
