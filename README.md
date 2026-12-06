# Aurum Web Design

*Websites that look like you paid more.*

Website for **Aurum Web Design** (aurumwebdesign.com). "Aurum" is Latin for gold.

## Files

- `index.html`: the page content
- `styles.css`: colors, fonts and layout (gold and black theme)
- `script.js`: animations, mobile menu and contact form
- `favicon.svg`: the "Au" browser-tab icon
- `work/shots/`: preview images of the live projects shown on the homepage
- `ad/`: a standalone promotional page

## Run it locally

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Customizing

- **Contact email:** change `aurumwebsitedesigns@gmail.com` in `index.html` and in `CONTACT_EMAIL` in `script.js`.
- **WhatsApp number:** change `19147481692` in `index.html` (two links) and in `WHATSAPP_NUMBER` in `script.js`. The leading `1` is the US country code.
- **Animations:** they switch off automatically for visitors who have "reduce motion" turned on, and the opening animation plays once per visit.
- **Colors:** edit the variables at the top of `styles.css` (`--gold`, `--bg`, and so on).

## Deploying

It's a plain static site, so it works on GitHub Pages, Netlify, Vercel or Cloudflare Pages with no build step.
- `img/hero-sky.jpg`, `img/hero-stars.jpg`, `img/hero-peaks.webp`, `img/hero-skymask.png`: hero background layers (Unsplash photo, toned to match the ads, with an added Milky Way). The stars drift slowly and shooting stars cross the sky.
- `img/moon.png`: the moon over the hero background
- `img/hero-sunset.jpg`: sunset version of the hero, which fades into the night sky as you scroll
