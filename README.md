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
