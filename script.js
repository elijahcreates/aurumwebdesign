(() => {
  "use strict";
  window.__aurum = true;

  const root = document.documentElement;
  const motion = root.classList.contains("motion");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  // Each feature runs on its own so one failure can't break the rest of the page.
  const safely = (fn) => { try { fn(); } catch (err) { console.error(err); } };

  const WHATSAPP_NUMBER = "19147481692";
  const CONTACT_EMAIL = "aurumwebsitedesigns@gmail.com";

  // Things that update while the page scrolls.
  const scrollTasks = [];
  let scrollQueued = false;
  const runScrollTasks = () => {
    scrollQueued = false;
    const y = window.scrollY;
    scrollTasks.forEach((task) => task(y));
  };
  const queueScroll = () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(runScrollTasks);
    }
  };
  window.addEventListener("scroll", queueScroll, { passive: true });
  window.addEventListener("resize", queueScroll);

  /* ---------- Mobile menu ---------- */
  const toggle = $(".nav-toggle");
  const links = $("#nav-links");
  const setMenu = (open) => {
    links.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  safely(() => {
    toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));
    links.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  });

  /* ---------- Footer year ---------- */
  safely(() => { $("#year").textContent = new Date().getFullYear(); });

  /* ---------- Nav: gold progress bar, hides on the way down, returns on the way up ---------- */
  safely(() => {
    const nav = $(".nav");
    let lastY = window.scrollY;
    scrollTasks.push((y) => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      nav.style.setProperty("--sp", max > 0 ? clamp(y / max, 0, 1).toFixed(4) : "0");
      // Touch screens: keep the bar in place; hiding it fights the browser's own toolbar and looks jumpy.
      if (!motion || !finePointer) return;
      const menuOpen = links.classList.contains("open");
      if (y > lastY + 4 && y > 300 && !menuOpen) nav.classList.add("nav-hidden");
      else if (y < lastY - 4 || y <= 300) nav.classList.remove("nav-hidden");
      lastY = y;
    });
  });

  /* ---------- Split text into words ---------- */
  const splitWords = (el, className) => {
    const words = [];
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((token) => {
            if (!token) return;
            if (/^\s+$/.test(token)) { frag.appendChild(document.createTextNode(" ")); return; }
            const word = document.createElement("span");
            word.className = className;
            const inner = document.createElement("span");
            inner.textContent = token;
            word.appendChild(inner);
            words.push(word);
            frag.appendChild(word);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          walk(child);
        }
      });
    };
    walk(el);
    return words;
  };

  /* ---------- Reveal on scroll ---------- */
  safely(() => {
    if (!motion) return;

    $$("[data-split]").forEach((el) => {
      splitWords(el, "w").forEach((word, i) => word.firstChild.style.setProperty("--i", i));
    });
    $$("[data-stagger]").forEach((group) => {
      Array.from(group.children).forEach((child, i) => child.style.setProperty("--i", i));
    });

    const targets = $$("[data-reveal], [data-split], .wordmark");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("in"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    targets.forEach((el) => observer.observe(el));
  });

  /* ---------- Hero: an occasional shooting star ---------- */
  safely(() => {
    const layer = $(".hero-shooting");
    if (!motion || !layer) return;
    const hero = $(".hero");
    let visible = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; }).observe(hero);
    }
    const rand = (a, b) => a + Math.random() * (b - a);
    const spawn = () => {
      if (visible && !document.hidden) {
        const s = document.createElement("span");
        s.className = "shoot";
        s.style.left = rand(25, 92).toFixed(1) + "%";
        s.style.top = rand(4, 34).toFixed(1) + "%";
        s.style.setProperty("--a", rand(148, 166).toFixed(1) + "deg");
        s.style.setProperty("--dist", Math.round(rand(320, 560)) + "px");
        s.addEventListener("animationend", () => s.remove());
        layer.appendChild(s);
      }
      setTimeout(spawn, rand(8000, 15000));
    };
    setTimeout(spawn, 3500);
  });

  /* ---------- Work: covered cards shrink back as the next one slides over (mouse devices only) ---------- */
  safely(() => {
    if (!motion || !finePointer) return;
    const cards = $$(".stack-card");
    if (cards.length < 2) return;
    scrollTasks.push(() => {
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        if (!next) return;
        const a = card.getBoundingClientRect();
        const b = next.getBoundingClientRect();
        // 0 when the next card is a full card-height away, 1 when it has fully covered this one
        const t = clamp(1 - (b.top - a.top) / a.height, 0, 1);
        card.style.transform = `scale(${(1 - t * 0.06).toFixed(4)})`;
        card.style.filter = `brightness(${(1 - t * 0.45).toFixed(3)})`;
      });
    });
  });

  /* ---------- Hero: sunset fades into the night as you scroll, with passing birds ---------- */
  safely(() => {
    const scene = $(".hero-scene");
    const hero = $(".hero");
    const sunset = $(".hero-sunset");
    const moon = $(".hero-moon");
    const birds = $(".hero-birds");
    if (!scene || !sunset || !motion) return;

    if (finePointer) {
      // Mouse devices: the fade follows the scroll position exactly.
      sunset.style.transition = "none";
      moon.style.transition = "none";
      scrollTasks.push((y) => {
        const t = clamp(y / (hero.offsetHeight * 0.75), 0, 1);
        sunset.style.opacity = (1 - t).toFixed(3);
        birds.style.opacity = (1 - t).toFixed(3);
        moon.style.opacity = t.toFixed(3);
      });
    } else {
      // Touch screens: switch to night once you are a little way down, with a smooth timed fade.
      scrollTasks.push((y) => scene.classList.toggle("is-night", y > hero.offsetHeight * 0.3));
    }

    let visible = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(hero);
    }
    const flock = () => {
      if (visible && !document.hidden && parseFloat(getComputedStyle(birds).opacity) > 0.3) {
        const f = document.createElement("div");
        f.className = "flock";
        f.style.top = (innerWidth < 760 ? 3 + Math.random() * 5 : 12 + Math.random() * 22).toFixed(1) + "%";
        const n = 5 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          const size = 16 + Math.random() * 10;
          s.setAttribute("viewBox", "0 0 24 12");
          s.setAttribute("width", size.toFixed(1));
          s.setAttribute("height", (size / 2).toFixed(1));
          s.style.left = (i * 26 + Math.random() * 14).toFixed(1) + "px";
          s.style.top = (Math.abs(i - n / 2) * 9 + Math.random() * 8).toFixed(1) + "px";
          const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
          p.setAttribute("d", "M1 6 Q6 1 12 7 Q18 1 23 6");
          p.style.animationDelay = (-Math.random() * 0.6).toFixed(2) + "s";
          s.appendChild(p);
          f.appendChild(s);
        }
        f.addEventListener("animationend", () => f.remove());
        birds.appendChild(f);
      }
      setTimeout(flock, 11000);
    };
    setTimeout(flock, 1500);
  });

  /* ---------- Hero: depth on scroll (sky moves slower than the mountains) ---------- */
  // Mouse devices only: on touch screens scroll updates lag behind the finger and the layers jitter.
  safely(() => {
    if (!motion || !finePointer) return;
    const hero = $(".hero");
    const far = $$(".hero-sky, .hero-stars, .hero-moon");
    const near = $$(".hero-peaks, .hero-shooting");
    if (!hero || !far.length) return;
    scrollTasks.push((y) => {
      const h = hero.offsetHeight;
      if (y > h) return;
      far.forEach((el) => { el.style.translate = "0 " + (y * 0.5).toFixed(1) + "px"; });
      near.forEach((el) => { el.style.translate = "0 " + (y * 0.2).toFixed(1) + "px"; });
    });
  });

  /* ---------- Hero: content drifts away as you scroll (mouse devices only) ---------- */
  safely(() => {
    if (!motion || !finePointer) return;
    const hero = $(".hero");
    const inner = $(".hero-inner");
    scrollTasks.push((y) => {
      const height = hero.offsetHeight;
      if (y > height) return;
      const t = clamp(y / height, 0, 1);
      inner.style.transform = `translate3d(0, ${(y * 0.22).toFixed(1)}px, 0) scale(${(1 - t * 0.06).toFixed(4)})`;
      inner.style.opacity = (1 - t * 1.25).toFixed(3);
    });
  });

  /* ---------- Floating WhatsApp button appears after the first scroll ---------- */
  safely(() => {
    const fab = $(".wa-fab");
    if (!fab) return;
    let peeked = false;
    scrollTasks.push((y) => {
      fab.classList.toggle("show", y > 240);
      // Open the label once, briefly, so visitors notice they can ask for a quote.
      if (!peeked && y > 900) {
        peeked = true;
        fab.classList.add("peek");
        setTimeout(() => fab.classList.remove("peek"), 5000);
      }
    });
  });

  /* ---------- Price counts up when it scrolls into view ---------- */
  safely(() => {
    if (!motion || !("IntersectionObserver" in window)) return;
    $$("[data-count]").forEach((el) => {
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target)) return;
      // A hidden copy of the final number keeps the width fixed while the visible one counts.
      const ghost = document.createElement("span");
      ghost.className = "count-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = String(target);
      const live = document.createElement("span");
      live.className = "count-live";
      live.textContent = "0";
      el.classList.add("count");
      el.setAttribute("aria-label", String(target));
      el.textContent = "";
      el.append(ghost, live);

      const observer = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        const start = performance.now() + 250;
        const duration = 1400;
        const step = (now) => {
          const t = clamp((now - start) / duration, 0, 1);
          live.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, { threshold: 0.4 });
      observer.observe(el);
    });
  });

  /* ---------- Contact form: sends through WhatsApp or the visitor's email app ---------- */
  safely(() => {
    const form = $("#contact-form");
    const status = $(".form-status", form);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let valid = true;
      $$("[required]", form).forEach((field) => {
        const ok = field.value.trim() !== "" && (field.type !== "email" || /\S+@\S+\.\S+/.test(field.value));
        field.classList.toggle("invalid", !ok);
        if (!ok) valid = false;
      });
      if (!valid) {
        status.textContent = "Please fill in your name, a valid email and a short message.";
        return;
      }

      const data = new FormData(form);
      const via = (e.submitter && e.submitter.dataset.via) || "whatsapp";
      const lines = [
        `Name: ${data.get("name")}`,
        `Email: ${data.get("email")}`,
        `Business: ${data.get("business") || "-"}`,
        "",
        data.get("message"),
      ];

      if (via === "email") {
        const subject = `New project inquiry from ${data.get("name")}`;
        window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
        status.textContent = "Thanks! Your email app should open with your message ready to send.";
      } else {
        const text = ["Hi Aurum Web Design, I'd like a quote for a website.", "", ...lines].join("\n");
        window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        status.textContent = "Thanks! WhatsApp should open with your message ready to send.";
      }
      form.reset();
    });
  });

  runScrollTasks();
})();
