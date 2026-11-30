# Written — website prototype (v2)

Interactive 3D prototype for **Written** (boxer briefs & crew socks). Static site — no build step. Every push to `main` deploys on Vercel.

## What's inside
| Section | What it does |
|---|---|
| Hero | 3D embroidered **Written** logo with a refracting blue diamond, floating 3D socks and gems; reacts to cursor and scroll |
| The Crew Sock | Pinned, scroll-driven 3D product tour (embroidery → ribs → heel) with live hotspots, then a colour configurator (drag to spin) |
| The Boxer Brief | Elastic 3D waistband you can grab and stretch (logos stretch with it), live stretch meter |
| Lookbook | 3D ring of curved panels (photos + live 3D sock renders); scroll/drag to turn, click to shop |
| Signed◆ | Statement section where the full stop is a real 3D diamond in a field of gems |
| Shop | Product grid with hover image swap + quick add, cart drawer, 3-step **demo** checkout (no payments) |

## Tech
- **three.js r187** (vendored in `assets/vendor/three`) — one shared WebGL renderer draws every 3D section into its own area of the page (scissor views).
- **GSAP 3.15** (ScrollTrigger, SplitText — free for commercial use) for scroll choreography and text reveals.
- Self-hosted fonts: Archivo (variable) + Instrument Serif (OFL).
- All 3D objects are generated in code (`assets/js/gl/`): `sock.js` (procedural sock), `logo3d.js`, `bandStage.js` (spring physics), `materials.js` (diamond shader, knit/rib/stitch normal maps).

## Editing
- Prices, currency, delivery options, products: `assets/js/shop.js`.
- Colourways for the sock: `COLORWAYS` in `assets/js/gl/sock.js`.
- Colours & fonts: top of `assets/css/style.css`.
- To use a real 3D product model later: drop a `.glb` in `assets/models/` — `GLTFLoader` is already vendored.

`dev/` holds a debug page and is excluded from deploys (`.vercelignore`).
