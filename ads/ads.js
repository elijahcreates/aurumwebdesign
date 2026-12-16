// Ads & videos page motion, copied from the Truus agency site (truus.co, Awwwards Site of the Day):
//  - Lenis smooth scroll synced with GSAP
//  - pinned horizontal words whose letters bounce in with elastic easing
//  - fanned service cards that spread apart with an elastic bounce on hover (stacked scroll reveal on phones)
//  - cards and labels that fling with inertia when the mouse leaves them
//  - hand-drawn lines that draw themselves in on scroll
//  - double marquee of colour tiles
//  - footer letters that pop up and get pushed by fast mouse swipes, wiggling links
//  - pink "click" cursor bubble, and a tab title that changes when you leave the tab
(() => {
  "use strict";
  const titleOrig = document.title;
  document.addEventListener("visibilitychange", () => {
    document.title = document.hidden ? "Hey, over here! \u{1F44B}" : titleOrig;
  });

  let reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduce || !window.gsap || !window.ScrollTrigger) return;
  document.documentElement.classList.add("anim");
  gsap.registerPlugin(ScrollTrigger);
  if (window.InertiaPlugin) gsap.registerPlugin(InertiaPlugin);

  const W = () => innerWidth;
  const isPhone = matchMedia("(max-width: 768px)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // -- smooth scroll ---------------------------------------------------------------------------
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const drawIn = (paths, trigger, opts = {}) => {
    paths = gsap.utils.toArray(paths);
    paths.forEach((p) => {
      const len = p.getTotalLength ? p.getTotalLength() : 700;
      gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
    });
    return gsap.to(paths, Object.assign({
      strokeDashoffset: 0, duration: 1.2, ease: "power3.out", stagger: 0.3,
      scrollTrigger: { trigger, start: "top 70%", toggleActions: "play none none reverse" },
    }, opts));
  };

  // -- hero ------------------------------------------------------------------------------------
  const hero = document.querySelector(".hero");
  const heroTl = gsap.timeline({ delay: 0.15 });
  heroTl
    .from(".hero .badge", { scale: 0, rotation: -30, duration: 1.2, ease: "elastic.out(1, 0.4)" })
    .from(".hero .main-title", { y: 60, opacity: 0, duration: 0.9, ease: "power3.out" }, 0.1)
    .from(".hero .lead, .hero .cta-row", { y: 30, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.1 }, 0.35)
    .from(".hero .label", { scale: 0, opacity: 0, rotation: () => (Math.random() - 0.5) * 60, duration: 1.7, ease: "elastic.out(1, 0.4)", stagger: 0.12 }, 0.5)
    .from(".blob-hero", { scale: 0.4, opacity: 0, duration: 1.4, ease: "elastic.out(1, 0.6)" }, 0.2);
  const heroLines = hero.querySelectorAll(".draw path");
  heroLines.forEach((p) => { const l = p.getTotalLength(); gsap.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
  heroTl.to(heroLines, { strokeDashoffset: 0, duration: 1.2, ease: "power3.out", stagger: 0.3 }, 0.7);

  // -- horizontal words ------------------------------------------------------------------------
  const hw = document.querySelector(".hwords");
  if (hw) {
    const track = hw.querySelector(".hwords-track");
    const entrance = innerHeight, pinned = isPhone ? 1800 : 2500;
    const scrollTween = gsap.timeline({
      scrollTrigger: { trigger: hw, start: "top bottom", end: () => `+=${entrance + pinned}`, scrub: 1, invalidateOnRefresh: true },
    });
    scrollTween
      .fromTo(track, { x: () => W() }, { x: () => W() * 0.5, ease: "none", duration: entrance })
      .to(track, { x: () => -(track.scrollWidth - W() * 0.5), ease: "none", duration: pinned });
    ScrollTrigger.create({ trigger: hw, start: "top top", end: () => `+=${pinned}`, pin: true, pinSpacing: true, invalidateOnRefresh: true });
    hw.querySelectorAll(".letter").forEach((letter) => {
      gsap.from(letter, {
        yPercent: (Math.random() - 0.5) * 500, rotation: (Math.random() - 0.5) * 60, ease: "elastic.out(1.2, 1)",
        scrollTrigger: { trigger: letter, containerAnimation: scrollTween, start: "left 90%", end: "left 50%", scrub: 0.5 },
      });
    });
    hw.querySelectorAll(".hw-arrow path, .hw-arrow-end path").forEach((p) => {
      const len = p.getTotalLength();
      gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      gsap.to(p, { strokeDashoffset: 0, scrollTrigger: { trigger: p.closest("svg"), containerAnimation: scrollTween, start: "left 90%", end: "left 50%", scrub: 0.5 } });
    });
  }

  // -- service cards ---------------------------------------------------------------------------
  drawIn(".services .draw path", ".services");
  const cards = gsap.utils.toArray(".card");
  const rot = [4, -5, 5];
  if (cards.length && innerWidth > 1180) {
    gsap.set(cards, { rotation: (i) => rot[i], transform: "" });
    cards.forEach((card, index) => {
      card.addEventListener("mouseenter", () => {
        const hoverGap = 120, clusterGap = 150, cardWidth = 320;
        const hoveredLeft = card.offsetLeft;
        gsap.to(card, { x: 0, y: 50 - card.offsetTop, rotation: 0, scale: 1.08, duration: 0.9, ease: "elastic.out(1, 0.5)", overwrite: true });
        const right = cards.map((c, i) => ({ c, i })).filter((o) => o.i > index);
        const left = cards.map((c, i) => ({ c, i })).filter((o) => o.i < index).reverse();
        right.forEach((o, k) => {
          const tx = Math.max(hoveredLeft + cardWidth + hoverGap + k * clusterGap - o.c.offsetLeft, 10);
          gsap.to(o.c, { x: tx, y: tx * Math.tan(rot[o.i] * Math.PI / 180), rotation: rot[o.i], scale: 1, duration: 1, ease: "elastic.out(1, 0.5)", overwrite: true });
        });
        left.forEach((o, k) => {
          const tx = Math.min(hoveredLeft - hoverGap - cardWidth - k * clusterGap - o.c.offsetLeft, -10);
          gsap.to(o.c, { x: tx, y: tx * Math.tan(rot[o.i] * Math.PI / 180), rotation: rot[o.i], scale: 1, duration: 1, ease: "elastic.out(1, 0.5)", overwrite: true });
        });
      });
      card.addEventListener("mouseleave", () => {
        cards.forEach((c, i) => gsap.to(c, { x: 0, y: 0, scale: 1, rotation: rot[i], duration: 1, ease: "elastic.out(1, 0.5)", overwrite: true, zIndex: i + 1, delay: 0.08 }));
      });
    });
  } else if (cards.length && isPhone) {
    // stacked cards that slide up one over another while the deck is pinned
    const wrap = document.querySelector(".cards-wrapper");
    const per = innerHeight * 0.8, navH = 60, mrot = [-6, 4, -8];
    cards.forEach((card, i) => gsap.set(card, { position: "absolute", left: "50%", top: 0, xPercent: -50, y: i === 0 ? 0 : innerHeight * 1.1, rotation: mrot[i], zIndex: i + 1 }));
    gsap.set(wrap, { height: innerHeight * 0.7 + per * (cards.length - 1) });
    ScrollTrigger.create({ trigger: wrap, start: `top ${navH}px`, end: `+=${per * (cards.length - 1)}`, pin: true, pinSpacing: true });
    cards.forEach((card, i) => {
      if (!i) return;
      gsap.fromTo(card, { y: innerHeight * 1.1 }, { y: 0, ease: "power3.out",
        scrollTrigger: { trigger: wrap, start: `top+=${(i - 1) * per} ${navH}px`, end: `top+=${i * per} ${navH}px`, scrub: 0.4 } });
    });
  }

  // -- inertia fling (motion cards + labels) ----------------------------------------------------
  const fling = (el, mult, rmult) => {
    let lastX = 0, lastY = 0, sx = 0, sy = 0;
    const r0 = gsap.getProperty(el, "rotation"), x0 = gsap.getProperty(el, "x"), y0 = gsap.getProperty(el, "y");
    el.addEventListener("mouseenter", (e) => { sx = sy = 0; lastX = e.clientX; lastY = e.clientY; });
    el.addEventListener("mousemove", (e) => { sx = e.clientX - lastX; sy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; });
    el.addEventListener("mouseleave", () => {
      if (!window.InertiaPlugin) return;
      gsap.to(el, { inertia: { x: { velocity: sx * mult, end: x0 }, y: { velocity: sy * mult, end: y0 }, rotation: { velocity: sx * rmult, end: r0 } } });
    });
  };
  if (fine) {
    document.querySelectorAll(".m-card").forEach((el) => fling(el, 20, 1.5));
    document.querySelectorAll(".label").forEach((el) => fling(el, 25, 2));
  }
  const mtl = gsap.timeline({ scrollTrigger: { trigger: ".motion", start: "top 70%", toggleActions: "play none none reverse" } });
  const mLine = document.querySelector(".motion .draw path");
  if (mLine) { const l = mLine.getTotalLength(); gsap.set(mLine, { strokeDasharray: l, strokeDashoffset: l }); mtl.to(mLine, { strokeDashoffset: 0, duration: 1.5, ease: "power2.out" }, 0.2); }
  mtl.from(".labels-m .label", { scale: 0, opacity: 0, rotation: -30, duration: 1.7, ease: "elastic.out(1, 0.4)", stagger: 0.15 }, 0.3);
  mtl.from(".m-card", { y: 80, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.12 }, 0);

  // -- double marquee heading ------------------------------------------------------------------
  const dmLine = document.querySelector(".draw-dm");
  if (dmLine) {
    gsap.set(dmLine.querySelector("path"), { strokeDashoffset: 0 });
    gsap.set(dmLine, { scaleX: 0, opacity: 0, transformOrigin: "left" });
    gsap.timeline({ scrollTrigger: { trigger: ".dm", start: "top 70%", toggleActions: "play none none reverse" } })
      .to(dmLine, { scaleX: 1, opacity: 1, duration: 1, ease: "power2.out" })
      .from(".blob-dm", { scale: 0.5, opacity: 0, duration: 1.2, ease: "elastic.out(1, 0.6)" }, 0);
  }

  // -- footer: letters pop up, then get pushed by fast swipes -----------------------------------
  const big = gsap.utils.toArray(".foot-big .letter");
  const rots = [12, -10, 8, -12, 10, -8];
  gsap.set(big, { scale: 0, opacity: 0, transformOrigin: "center bottom", rotation: (i) => rots[i % rots.length] });
  gsap.to(big, { scale: 1, opacity: 1, rotation: (i) => rots[i % rots.length] * 0.3, duration: 0.7, ease: "back.out(1.7)", stagger: 0.12,
    scrollTrigger: { trigger: ".foot-big", start: "top 95%", toggleActions: "play none none reverse" } });
  if (fine) {
    const R = 180, STRENGTH = 4, MAX = 55, MIN_SPEED = 3;
    let px = 0, py = 0;
    const clamp = (v) => Math.max(-MAX, Math.min(MAX, v));
    document.addEventListener("mousemove", (e) => {
      const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      const speed = Math.hypot(dx, dy);
      if (speed <= MIN_SPEED) return;
      big.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const dist = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const on = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (on || dist >= R * 2) return;
        const f = 1 - dist / (R * 2), base = rots[i % rots.length] * 0.3;
        const pxv = clamp(dx * STRENGTH * f), pyv = clamp(dy * STRENGTH * f);
        gsap.killTweensOf(el, "x,y,rotation");
        gsap.to(el, { x: pxv, y: pyv, rotation: base + pxv * 0.25, duration: 0.18, ease: "power3.out" });
        gsap.to(el, { x: 0, y: 0, rotation: base, duration: 1.1, ease: "elastic.out(1, 0.35)", delay: 0.18 });
      });
    });
    // wiggle on hover
    document.querySelectorAll(".f-big, .f-mail, .nav-wa, .nav-btn").forEach((el) => {
      let tw;
      el.addEventListener("mouseenter", () => { tw = gsap.to(el, { rotation: el.matches(".nav-wa") ? 5 : 1, duration: 0.17, repeat: -1, yoyo: true, ease: "steps(1)" }); });
      el.addEventListener("mouseleave", () => { if (tw) { tw.kill(); gsap.to(el, { rotation: 0, duration: 0.3, ease: "power2.out" }); } });
    });

    // -- cursor bubble -------------------------------------------------------------------------
    const bubble = document.querySelector(".cursor-bubble");
    if (bubble) {
      const xTo = gsap.quickTo(bubble, "x", { duration: 0.5, ease: "power3" });
      const yTo = gsap.quickTo(bubble, "y", { duration: 0.5, ease: "power3" });
      let on = false;
      gsap.set(bubble, { rotation: -30 });
      addEventListener("mousemove", (e) => { xTo(e.clientX + 13); yTo(e.clientY - 43); });
      const hide = () => { on = false; gsap.killTweensOf(bubble, "opacity,scale,rotation"); gsap.to(bubble, { opacity: 1, scale: 0, rotation: -30, duration: 0.3, ease: "sine.inOut" }); };
      document.addEventListener("mouseover", (e) => {
        const found = e.target.closest("a");
        if (found && !on) {
          on = true;
          bubble.textContent = found.matches(".brand") ? "to home" : "click";
          gsap.killTweensOf(bubble, "opacity,scale,rotation");
          gsap.to(bubble, { opacity: 1, scale: 1, rotation: 0, duration: 1.7, delay: 0.1, ease: "elastic.out(1, 0.4)" });
        } else if (!found && on) hide();
      });
      document.addEventListener("mouseleave", () => { if (on) hide(); });
    }
  }

  addEventListener("load", () => ScrollTrigger.refresh());
})();
