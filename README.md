# Written — website prototype

Interactive 3D prototype for **Written** high crew socks. Static site, no build step. Every push to `main` deploys straight to the live site (https://written-first.vercel.app — public, no login).

## What's inside
| Section | What it does |
|---|---|
| Hero | 3D embroidered **Written** logo with a refracting diamond, floating knit socks in the real colourways and gems in every thread colour; reacts to cursor and scroll |
| 01 The High Crew Sock | Pinned, scroll-driven 3D story: the needle stitches the logo onto the sock, the camera dives into the satin threads (press & hold to zoom further), then the heel opens up into terry loops that squash under a footstep, and the leg into rib knit that stretches open and turns to its side to show the yarn. Ends in a configurator: white/black sock × diamond thread colour, with the matching real product photo |
| 02 The Pouch | The 3-pack pouch in 3D with a foil glint; tilt with the cursor |
| 03 Lookbook | 3D ring of curved photo panels; scroll/drag to turn, click to shop |
| 04 Thread colours | Diamond rain in every thread colour with real physics: sweep the gems with the cursor, pick a colour to flood the rain, then shop it |
| 05 Shop | Product grid with thread-colour dots, hover image swap and quick add; cart drawer; 3-step **demo** checkout (no payments connected) |

## The thread
`assets/js/thread.js` (a plain script, so it starts before the 3D loads) draws one thread through the whole site: the needle writes the signature on the loading screen, then the same needle and thread become the cursor. The sock tour borrows the needle to stitch the logo (`WrittenThread.lead / release`), and the thread takes the colour you pick.

## How the 3D works
- **three.js r187** (vendored in `assets/vendor/three`). One shared WebGL renderer draws every 3D section into its own area of the page (scissor views), so the page only has one GPU context.
- **The sock is generated in code** (`assets/js/gl/sock.js`): a tube swept along the leg-heel-foot curve, with a procedural knit shader on top. The shader draws the welt cuff, 32 ribs, V-shaped knit stitches, cushioned heel/sole/toe zones, the instep mesh panel, the linking seams and the logo as raised satin-stitch embroidery. Nothing is a baked texture except the logo mask, so colour changes are instant and can be animated.
- **The embroidery** is baked from the logo by `tools/bake_embroidery.py`: satin threads across every stroke, a raised border and fill on the diamond, and the order the needle stitches it in (`assets/img/emb-*.webp`, `assets/data/pen.json`). `tools/build_thread.py` then puts the needle path into `thread.js` and the loading-screen signature.
- **The yarn models** (`assets/js/gl/yarn.js`) sweep each row of knitting as one twisted yarn through hand-shaped loops: 1×1 rib and a terry pile.
- **Diamonds** use a custom refraction shader with dispersion (`materials.js`); the rain is an instanced mesh with simple sphere physics (`signed.js`).
- **GSAP 3.15** (ScrollTrigger, SplitText — free for commercial use) drives scroll choreography and text reveals.
- Self-hosted fonts: Archivo (variable) + Instrument Serif (OFL).

## Editing
- Prices, currency, delivery options, products: `assets/js/shop.js`.
- Thread colours, sock bases and which threads go with which base: `assets/js/data.js`.
- Colours & fonts: top of `assets/css/style.css`.
- Product photos: `assets/img/socks/` (real sock photos), `assets/img/pouch*.webp`.
- Boxers are off this page for now (they'll get their own page). Their mockups stay in `assets/img/boxer/` and the photo viewer with the magnifier lens in `assets/js/gl/photoStage.js`, ready to reuse.
- To use a real 3D product model later: drop a `.glb` in `assets/models/` — `GLTFLoader` is already vendored.

`dev/` holds a debug page and is excluded from deploys (`.vercelignore`).
