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

## Deploy to Google Cloud

The site is static: `npm run build` writes everything to `dist/`. It is served from a Cloud Storage
bucket behind a global HTTPS load balancer with Cloud CDN (absolute paths like `/assets/...` need the
site at the root of a domain, so the bucket's own `storage.googleapis.com` URL is not enough).

The films, stills, zoom videos and turntable frames are not in git, so build and deploy from a machine
that has them in `public/`. `deploy.ps1` refuses to upload if any are missing.

One-time setup (bucket, IP, load balancer, certificate, HTTP→HTTPS redirect; safe to run again):

```powershell
gcloud auth login
.\deploy\setup-gcp.ps1 -Project <project-id> -Bucket <bucket-name> -Domain example.de,www.example.de
```

Then point an A record for each domain at the IP it prints; the certificate becomes active 15–60
minutes after DNS resolves. Leave out `-Domain` to try the site on `http://<ip>/` first.

Each release:

```powershell
.\deploy\deploy.ps1 -Bucket <bucket-name> -Project <project-id>
```

It builds, uploads bundles and media before the pages, then deletes files the new version no longer
uses. Caching: `/_app` (hashed bundles) one year, other files one hour, HTML always revalidated. Add
`-Invalidate` to flush the CDN right away.
