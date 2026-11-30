# Written — website prototype

Interactive 3D prototype for **Written** (crew socks & boxer briefs). Static site, no build step. Every push to `main` deploys on Vercel.

## What's inside
| Section | What it does |
|---|---|
| Hero | 3D embroidered **Written** logo with a refracting diamond, floating knit socks in the real colourways and gems in every thread colour; reacts to cursor and scroll |
| 01 The Crew Sock | Pinned, scroll-driven 3D tour (embroidery → ribs → heel) with large captions and live hotspots, then a configurator: white/black sock × diamond thread colour, with the matching real product photo. Changing colour sends a dye line down the sock and a burst of diamonds |
| 02 The Pouch | The 3-pack pouch in 3D with a foil glint; tilt with the cursor |
| 03 The Boxer Brief | The real product photos in WebGL: liquid transitions, a magnifier lens on the embroidery, hotspots pinned to the photo, and the waistband diamond in all 8 thread colours |
| 04 Lookbook | 3D ring of curved photo panels; scroll/drag to turn, click to shop |
| 05 Thread colours | Diamond rain in every thread colour with real physics: sweep the gems with the cursor, pick a colour to flood the rain, then shop it |
| 06 Shop | Product grid with thread-colour dots, hover image swap and quick add; cart drawer; 3-step **demo** checkout (no payments connected) |

## How the 3D works
- **three.js r187** (vendored in `assets/vendor/three`). One shared WebGL renderer draws every 3D section into its own area of the page (scissor views), so the page only has one GPU context.
- **The sock is generated in code** (`assets/js/gl/sock.js`): a tube swept along the leg-heel-foot curve, with a procedural knit shader on top. The shader draws the welt cuff, 32 ribs, V-shaped knit stitches, cushioned heel/sole/toe zones, the instep mesh panel, the linking seams and the logo as raised satin-stitch embroidery. Nothing is a baked texture except the logo mask, so colour changes are instant and can be animated.
- **Diamonds** use a custom refraction shader with dispersion (`materials.js`); the rain is an instanced mesh with simple sphere physics (`signed.js`).
- **GSAP 3.15** (ScrollTrigger, SplitText — free for commercial use) drives scroll choreography and text reveals.
- Self-hosted fonts: Archivo (variable) + Instrument Serif (OFL).

## Editing
- Prices, currency, delivery options, products: `assets/js/shop.js`.
- Thread colours, sock bases and which threads go with which base: `assets/js/data.js`.
- Colours & fonts: top of `assets/css/style.css`.
- Product photos: `assets/img/socks/` (real sock photos), `assets/img/boxer/` (boxer photos with the diamond recoloured per thread — mockups made from the real photo), `assets/img/pouch*.webp`.
- To use a real 3D product model later: drop a `.glb` in `assets/models/` — `GLTFLoader` is already vendored.

`dev/` holds a debug page and is excluded from deploys (`.vercelignore`).
