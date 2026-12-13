// Chat assistant in the bottom-right corner. When AI_URL points at the deployed api/chat.js
// (a Vercel function holding the AI key), questions are answered by Claude; if that's not set or
// can't be reached, it answers common questions from the site's own facts (price, timeline,
// ownership, hosting, stores...) and hands anything else to a person on WhatsApp or email.
(() => {
  "use strict";
  // the deployed assistant, e.g. "https://<project>.vercel.app/api/chat"; empty = built-in answers only
  const AI_URL = "";
  const WA = "https://wa.me/19147481692?text=";
  const QUOTE = WA + encodeURIComponent("Hi Aurum Web Design, I'd like a quote for a website.");
  const EMAIL = "mailto:aurumwebsitedesigns@gmail.com";

  const quoteBtn = { label: "Get a free quote", href: QUOTE };
  const talkBtns = [{ label: "Message us on WhatsApp", href: QUOTE }, { label: "Email us", href: EMAIL }];

  // first match wins, so the more specific topics come first
  const topics = [
    { re: /\b(talk|human|person|someone|call|whatsapp|e-?mail|contact|reach|phone number|text you)\b/i,
      a: "Happy to connect you with the team. Message us on WhatsApp or send an email and we'll get back to you quickly.", btns: talkBtns },
    { re: /\b(price|prices|pricing|cost|costs|how much|cheap|expensive|budget|quote|\$|dollars?|pay)\b/i,
      a: "Websites start at $499. The final price depends on the pages and features you need, and you get a free quote with the exact price before any work begins.", btns: [quoteBtn] },
    { re: /\b(store|shop|e-?commerce|payments?|checkout|sell|selling|subscriptions?|stripe)\b/i,
      a: "Yes. We build custom online stores, payment processing, subscriptions and other advanced integrations.", btns: [quoteBtn] },
    { re: /\b(how long|time|timeline|fast|quick|days?|weeks?|when|ready|deadline)\b/i,
      a: "Most sites are live in 2–4 business days: Discover, Design, Develop, then Launch, with support after." },
    { re: /\b(process|steps|how does (it|this) work|how do you work)\b/i,
      a: "Four steps: Discover (your business and goals), Design (a custom design for you to review), Develop (a fast, mobile-first build) and Launch (live, with support after)." },
    { re: /\b(phones?|mobile|tablets?|ipad|iphone|android|responsive|devices?)\b/i,
      a: "Yes. Every site is designed for phones first and works on every device." },
    { re: /\b(own|ownership|mine|belongs?)\b/i,
      a: "Yes. The site and everything on it are yours." },
    { re: /\b(redo|redesign|existing|current site|old site|update my|refresh|revamp)\b/i,
      a: "Yes. We can fully redesign your existing website." },
    { re: /\b(host|hosting|maintain|maintenance|support|domain|updates|ongoing)\b/i,
      a: "Yes. Hosting, maintenance and ongoing support can be arranged to fit your business." },
    { re: /\b(examples?|portfolio|work|clients?|past projects?|samples?)\b/i,
      a: "Have a look at some recent sites in the Work section.", btns: [{ label: "See our work", href: "#work", local: true }] },
    { re: /\b(seo|google|search engines?|rank)\b/i,
      a: "Every site is built clean and fast, which search engines reward. For anything more specific, the team can walk you through it.", btns: talkBtns },
    { re: /^\s*(hi|hey|hello|yo|hiya|good (morning|afternoon|evening))\b/i,
      a: "Hi! Ask me anything about pricing, timelines or what we build." },
    { re: /\b(thanks|thank you|thx|ty|cheers|great|perfect|awesome)\b/i,
      a: "Anytime! If you're ready, grab a free quote and we'll get started.", btns: [quoteBtn] },
  ];
  const fallback = { a: "Good question. That one's best answered by the team directly, and they reply fast.", btns: talkBtns };
  const chips = ["How much is a website?", "How long does it take?", "Can you build an online store?", "Do I own my site?", "Talk to a person"];

  const icon = {
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10.2l-4.5 3.8c-.7.6-1.7.1-1.7-.8V5.5A2.5 2.5 0 0 1 6.5 3z" fill="currentColor"/><circle cx="8.5" cy="9.5" r="1.2" fill="#533afd"/><circle cx="12" cy="9.5" r="1.2" fill="#533afd"/><circle cx="15.5" cy="9.5" r="1.2" fill="#533afd"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const root = document.createElement("div");
  root.className = "chat";
  root.innerHTML = `
    <div class="chat-panel" id="chat-panel" role="dialog" aria-label="Aurum assistant" hidden>
      <div class="chat-head">
        <span class="chat-avatar" aria-hidden="true">A</span>
        <div><b>Aurum assistant</b><small><i></i>${AI_URL ? "AI assistant, replies in seconds" : "Here to help, replies instantly"}</small></div>
        <button class="chat-x" type="button" aria-label="Close chat">${icon.close}</button>
      </div>
      <div class="chat-log" aria-live="polite"></div>
      <div class="chat-chips"></div>
      <form class="chat-form">
        <input type="text" name="q" placeholder="Ask about pricing, timelines…" autocomplete="off" aria-label="Your question" maxlength="300">
        <button type="submit" aria-label="Send">${icon.send}</button>
      </form>
      <p class="chat-note">Answers are a guide. Your final price is confirmed in your free quote.</p>
    </div>
    <button class="chat-fab" type="button" aria-label="Open chat" aria-expanded="false" aria-controls="chat-panel">${icon.chat}<span class="chat-ping" aria-hidden="true"></span></button>`;
  document.body.appendChild(root);

  const panel = root.querySelector(".chat-panel"), log = root.querySelector(".chat-log");
  const fab = root.querySelector(".chat-fab"), form = root.querySelector(".chat-form"), input = form.q;
  const chipBox = root.querySelector(".chat-chips");
  let greeted = false;

  function bubble(who, text, btns) {
    const m = document.createElement("div");
    m.className = "msg " + who;
    const p = document.createElement("p");
    p.textContent = text;
    m.appendChild(p);
    if (btns && btns.length) {
      const row = document.createElement("div");
      row.className = "msg-btns";
      btns.forEach((b) => {
        const a = document.createElement("a");
        a.href = b.href;
        a.textContent = b.label;
        if (b.local) a.addEventListener("click", () => toggle(false));
        else if (b.href.startsWith("http")) { a.target = "_blank"; a.rel = "noopener"; }
        row.appendChild(a);
      });
      m.appendChild(row);
    }
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
  }

  function typing() {
    const dots = document.createElement("div");
    dots.className = "msg bot typing";
    dots.innerHTML = "<p><span></span><span></span><span></span></p>";
    log.appendChild(dots);
    log.scrollTop = log.scrollHeight;
    return dots;
  }

  // the built-in answers (also the backup when the AI can't be reached)
  function localReply(q, dots) {
    const t = topics.find((x) => x.re.test(q)) || fallback;
    setTimeout(() => { dots.remove(); bubble("bot", t.a, t.btns); history.push({ role: "assistant", content: t.a }); },
      550 + Math.min(700, t.a.length * 6));
  }

  const history = [];   // the conversation so far, sent to the AI so it can follow along
  let aiOn = !!AI_URL, busy = false;

  async function reply(q) {
    const dots = typing();
    if (!aiOn) return localReply(q, dots);
    busy = true;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(AI_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12) }),
        signal: ctl.signal,
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.reply) throw new Error(data.error || "status " + r.status);
      dots.remove();
      bubble("bot", data.reply, data.action === "quote" ? [quoteBtn] : data.action === "contact" ? talkBtns : null);
      history.push({ role: "assistant", content: data.reply });
    } catch (e) {
      if (!(e && e.name === "AbortError")) aiOn = false;   // unreachable: use the built-in answers from now on
      localReply(q, dots);
    } finally {
      clearTimeout(timer);
      busy = false;
    }
  }

  function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    bubble("me", q);
    history.push({ role: "user", content: q.slice(0, 600) });
    reply(q);
  }

  chips.forEach((c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = c;
    b.addEventListener("click", () => ask(c));
    chipBox.appendChild(b);
  });

  function toggle(open) {
    panel.hidden = !open;
    root.classList.toggle("open", open);
    fab.setAttribute("aria-expanded", String(open));
    fab.setAttribute("aria-label", open ? "Close chat" : "Open chat");
    fab.innerHTML = open ? icon.close : icon.chat;
    if (open) {
      if (!greeted) { greeted = true; bubble("bot", "Hi! I'm the Aurum assistant. Ask me about pricing, timelines or what we can build for you."); }
      if (matchMedia("(pointer: fine)").matches) input.focus();
    }
  }
  fab.addEventListener("click", () => toggle(panel.hidden));
  root.querySelector(".chat-x").addEventListener("click", () => { toggle(false); fab.focus(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { toggle(false); fab.focus(); } });
  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); input.value = ""; });
})();
