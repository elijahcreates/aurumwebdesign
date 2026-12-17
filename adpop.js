// Ads & videos card: slides in on the home page a few seconds after the loading screen, styled like the
// Ads page (truus.co look: cream card, blue blob, Epilogue + italic serif, pill labels, elastic pop).
// Closing it keeps it closed for the rest of the visit.
(() => {
  "use strict";
  let closed = false;
  try { closed = sessionStorage.getItem("adpop") === "x"; } catch (e) {}
  if (closed) return;
  const card = document.createElement("aside");
  card.className = "adpop";
  card.setAttribute("aria-label", "Ads and videos");
  card.innerHTML = `
    <button class="adpop-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
    <div class="adpop-blob" aria-hidden="true"></div>
    <span class="adpop-badge">new from aurum</span>
    <p class="adpop-title">ads that stop the <span class="adpop-it">scroll.</span></p>
    <p class="adpop-text">Video and picture ads for WhatsApp Status, Instagram and TikTok.</p>
    <div class="adpop-tags" aria-hidden="true"><span class="t-pink">whatsapp status</span><span class="t-green">tiktok</span><span class="t-blue">$100 per ad</span></div>
    <a class="adpop-btn" href="ads/">see ads &amp; videos</a>`;
  document.body.appendChild(card);
  const close = () => {
    card.classList.remove("in");
    try { sessionStorage.setItem("adpop", "x"); } catch (e) {}
    setTimeout(() => card.remove(), 600);
  };
  card.querySelector(".adpop-x").addEventListener("click", close);
  card.querySelector(".adpop-btn").addEventListener("click", () => { try { sessionStorage.setItem("adpop", "x"); } catch (e) {} });
  setTimeout(() => card.classList.add("in"), 4200);
})();
