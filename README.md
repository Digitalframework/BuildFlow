# Regelwerk landing page

React 19 + Vite + TypeScript, Ant Design 6, Animate UI primitives (Button, Highlight, Sliding Number), three.js for the demo model.

```powershell
npm install
npm run dev
npm run build
```

## Before launch

- **Name, contact, video:** `src/config/site.ts`. Title and description also sit in `index.html`.
- **Promo video:** lives in `src/assets` and is imported in `src/config/site.ts` (`promoVideo`). Chapter times are in `src/components/sections/ReviewVideo.tsx`.
- **Rules:** `src/data/rules.ts`. Limits follow the German model code (MBO) and DIN 18040-1. Have them checked by an expert, since each state applies its own LBO.
- **Demo model:** `src/components/viewer`. Ported from the Projekt1 Rohrsysteme page. Images and pipe data are in `public/viewer`; every view has its own link, for example `?demo=og-2`.
- **Rule Check building:** `src/data/plan.ts`. The plan drawing, 3D model and measured values all come from this file.
- **Header image:** `src/assets/building-render.png` is the original. The page uses the two WebP versions next to it.

## Deploy to Cloudflare Pages

The site is static: `npm run build` writes everything to `dist/`, and Cloudflare Pages serves it at
https://buildflow.info (free plan: unlimited traffic, max 25 MB per file).

The films, stills, zoom videos and turntable frames are not in git, so build and deploy from a machine
that has them in `public/`. The deploy script refuses to upload if any are missing.

First time:

```powershell
npx wrangler login
```

```powershell
npm run deploy
```

The first run creates the Pages project `coresai`; the site is then live on https://coresai.pages.dev. (Those names are shared by all Cloudflare users: if it is ever taken, Cloudflare adds a suffix, and Wrangler prints the real address at the end.)

Connect the domain once, in the Cloudflare dashboard: **Workers & Pages → coresai → Custom domains →
Set up a custom domain**, add `buildflow.info` and then `www.buildflow.info`. For the bare domain,
Cloudflare has to manage its DNS: add the site under **Add a domain** and change the nameservers at your
registrar to the two Cloudflare shows. HTTPS is set up automatically.

Each release: `npm run deploy`. To try a change first: `npm run deploy:preview` (own preview URL,
production unchanged). Cache rules and security headers are in `public/_headers`.

Keep the page cookie-free as the privacy policy says: leave **Bot Fight Mode** off and consider turning
off **Email Address Obfuscation** (Scrape Shield) for the domain.
