# Written — website prototype

Interactive 3D prototype for **Written** high crew socks. Static site, no build step. Every push to `main` deploys straight to the live site (https://written-first.vercel.app — public, no login).

## What's inside
| Section | What it does |
|---|---|
| Hero | 3D embroidered **Written** logo with a refracting diamond, floating knit socks in the real colourways — shaped as worn with the leg invisible (like ghost-mannequin product shots), logo side out, every one with a different diamond colour — and gems in every thread colour; reacts to cursor and scroll |
| 01 The High Crew Sock | Pinned, scroll-driven 3D story: the needle stitches the logo onto the sock, the camera dives into the satin threads (press & hold to zoom further), then the heel opens up into terry loops that squash under a footstep, and the leg into rib knit that stretches open and turns to its side to show the yarn. Ends in a configurator: white/black sock × diamond thread colour, with the matching real product photo. The logo side faces you in every chapter, and every colour change glides the camera onto the Written + diamond while the new colour is stitched through, then pulls back to the whole sock |
| 02 The Pouch | The 3-pack pouch in 3D with a foil glint; turns as you scroll past, tilt with the cursor |
| 03 Lookbook | 3D ring of curved photo panels; scroll/drag to turn, click to shop |
| 04 Thread colours | Diamond rain in every thread colour with real physics: sweep the gems with the cursor, pick a colour to flood the rain, then shop it |
| 05 Shop | Product grid with thread-colour dots, hover image swap and quick add; cart drawer; 3-step **demo** checkout (no payments connected) |

## Theme
White + emerald is the brand theme (`THEMES` in `assets/js/data.js`; the stylesheet's `--blue` variables hold the accent — the name is historical). `?theme=blue|maroon|green` previews the others.

## The thread
The thread wears the colour of what it stitches: black while it writes the word on the loading screen (white on a black sock), then the diamond's colour for the diamond; as the cursor it wears the diamond colour you last picked anywhere (`setColour` / `setInk`).

`assets/js/thread.js` (a plain script, so it starts before the 3D loads) draws one thread through the whole site: the needle writes the signature on the loading screen, then the same needle and thread become the cursor (a short thread, about 90px including the needle: `N`/`SEG` at the top of `tools/thread.src.js`). The sock tour borrows the needle to stitch the logo (`WrittenThread.lead / release`), and the thread takes the colour you pick.

## How the 3D works
- **three.js r187** (vendored in `assets/vendor/three`). One shared WebGL renderer draws every 3D section into its own area of the page (scissor views), so the page only has one GPU context.
- **The sock is generated in code** (`assets/js/gl/sock.js`) to match the client's product mockup: a tube swept along the profile of a foot on tiptoe (`PROFILE`; landmarks along it in `S`), shaped like a foot inside it, with a procedural knit shader on top — a folded cuff, 40 fine flat ribs down the leg, a plain ankle band, the heel pocket with its gore seam, mesh on the top of the foot, a ribbed arch band and the toe seam. The logo sits high on the outer side (`LOGO`); seen from that side the foot points left, as in the mockup. There's no visible leg form: like a ghost-mannequin product shot, the sock keeps its worn shape and the inside falls into shadow below the open cuff. `dev/leg.html` previews one sock (`?b=white&t=red&ry=-0.3`; `&logo&d=0.2&lx=949&ly=207` puts the camera on the diamond). The shader draws the welt cuff, 32 ribs, V-shaped knit stitches, cushioned heel/sole/toe zones, the instep mesh panel, the linking seams and the logo as raised satin-stitch embroidery. Nothing is a baked texture except the logo mask, so colour changes are instant and can be animated.
- **The embroidery** is baked from the logo by `tools/bake_embroidery.py` into `tools/emb/` (copy `emb-n/m/d.webp` to `assets/img/`): satin columns of packed threads across every stroke, and the diamond as the real one is made — a narrow satin border with a pinked edge around a tatami fill of short, slightly bent stitches. It writes normals (`emb-n`), coverage + stitch order (`emb-m`), and thread direction / brightness / occlusion (`emb-d`), which the sock shader turns into satin sheen that changes with the light. The embroidered diamond is bigger than the drawn logo's (as on the real socks): `EMB_DIA` in `sock.js` and `DIA_K/DX/DY` in the bake must match. `tools/build_thread.py` then puts the needle path into `thread.js` and the loading-screen signature — run it after a bake or any change to `tools/thread.src.js`.
- **The yarn models** (`assets/js/gl/yarn.js`) sweep each row of knitting as one twisted yarn through hand-shaped loops: 1×1 rib and a terry pile.
- **Diamonds** use a custom refraction shader with dispersion (`materials.js`); the rain is an instanced mesh with simple sphere physics (`signed.js`).
- **GSAP 3.15** (ScrollTrigger, SplitText — free for commercial use) drives scroll choreography and text reveals.
- **Scroll lengths:** the sock story is pinned for 395vh, laid out chapter by chapter in `LEN` at the top of `sockStage.js` (change it there and set `.sock` height in the CSS to the total + 100vh). The lookbook is pinned for 170vh; the pouch isn't pinned. Nothing is allowed to sit still while you scroll — `qa/dead_scroll.py` checks it.
- Self-hosted fonts: Archivo (variable) + Instrument Serif (OFL).

## Editing
- Prices, currency, delivery options, products: `assets/js/shop.js`.
- Thread colours, sock bases and which threads go with which base: `assets/js/data.js`.
- Colours & fonts: top of `assets/css/style.css`.
- Product photos: `assets/img/socks/` (real sock photos), `assets/img/pouch*.webp`. The black single-sock mockups other than Gun Metallic are the client's mockup with only the diamond recoloured (`tools/recolour_black_singles.py`), so the shop card swaps the diamond colour only.
- Boxers are off this page for now (they'll get their own page). Their mockups stay in `assets/img/boxer/` and the photo viewer with the magnifier lens in `assets/js/gl/photoStage.js`, ready to reuse.
- To use a real 3D product model later: drop a `.glb` in `assets/models/` — `GLTFLoader` is already vendored.

`hero-demo/` is a hero concept at `/hero-demo` (not linked from the main page): the product photo weaves itself in thread by thread (one WebGL shader, no three.js), then a needle and thread embroider the signature in stitch order. The embroidery is drawn from the same baked maps as the 3D sock (`assets/img/emb-*.webp`) and the needle follows the same pen path as the loading signature (`tools/emb/pen.min.json`, inlined in the page), so the logo stays sharp at any screen density. Thread colours match `assets/js/data.js`.

`hero-demo-2/` is a second hero concept at `/hero-demo-2`, a separate page with its own copies of the images: two knitting needles appear and knit the sock from toe to cuff (stitches on the needles, a strand to a ball of yarn, fresh stitches settling into the product photo), then the same needle and thread as in `hero-demo/` embroider the signature. The needles, loops and yarn are drawn on a 2D canvas over the WebGL sock.

`hero-demo-3/` and `hero-demo-4/` are the two versions of the approved `hero-demo/` concept the client asked to compare (each folder is self-contained). Both weave the sock, move in on the leg, embroider the signature as raised satin stitching, and move back out; they end on the same logo. In `hero-demo-3/` the needle writes like a hand with a loose trailing thread; in `hero-demo-4/` it punches like an embroidery machine (upright, bobbing, stepping side to side, with a taut thread). The only difference between the two pages is the `MACHINE` flag in the script. `hero-demo-3/` (the version chosen to go forward) also carries `emb-far-n.webp` and `emb-far-d.webp`: a coarser bake of the same logo (few, fat threads) that fades in as the view pulls back, so the finished logo still reads as stitching at whole-sock size. Their stitch maps (`emb-*.webp` in each folder) are a bolder bake than the 3D sock's: wider strokes, coarser satin running across the stroke, a larger diamond (`DIA.k` 2.4 in the page).

`hero-demo-5/` and `hero-demo-6/` are the hoop concept (each folder self-contained, built on `hero-demo-4/`): the sock weaves, is laid flat on a gridded table, an emerald hoop on a steel arm clamps the logo area and pulls the knit tight, a machine stitches the signature inside the ring punch by punch, then the hoop releases and the sock stands back up. `hero-demo-5/` is seen from above (a machine arm ending in an open presser-foot ring); `hero-demo-6/` from a low side angle (the stage is tilted in CSS 3D and an upright machine head is drawn in screen space over it). The only difference between the two pages is the `VIEW` value in the script.

`hero-demo-7/` is the approved hero (a copy of `hero-demo-3/`) followed by the first two steps of the "inside the sock" story, one step per scroll (the page uses scroll snapping). A round magnifier (`story.js`, three.js from `assets/vendor/`, yarn geometry in its own `yarn.js`) shows the terry cushion in the heel, then the rib knit of the leg being knitted row by row, stretched and released. `sock-final.webp` is a capture of the hero's last frame.

`hero-demo-8/` is a frozen copy of `hero-demo-7/` as it was when the weaving step was shown inside the round magnifier (commit 72441b4), kept so the two presentations can be compared side by side.

`hero-demo-9/` continues from `hero-demo-8/`: after the white rib has knitted, stretched and sprung back, the ring on the sock travels to the Written logo (and enlarges it slightly, like a small magnifier), and inside the big magnifier the light writes the Written script on the knit in black thread, then stitches the diamond. The pen path is in `pen.js` (from `tools/emb/pen.min.json`).

`hero-demo-10/` is `hero-demo-9/` with the coloured yarn row back: the light travels along the coloured row as in `hero-demo-8/`, then drops down onto the knit, writes Written in black, and returns to the row.

`hero-demo-11/` is `hero-demo-8/` with a different second scroll: the white rib (no coloured row, no knit-in) is pulled open and released; then the ring on the sock travels to the logo and the magnifier cross-fades to a close-up picture of the Written logo woven into the knit (`knit-logo.webp`, cropped from the owner's reference image), with a light travelling along its letters (the `ROUTE` polyline in `story.js`, traced from that picture). The light is drawn as a laser (beam, hot point, sparks, afterglow) on a 2D canvas.

`hero-demo-12/` is `hero-demo-11/` with the logo written by the laser: the magnifier first shows the same knit with the logo removed (`knit-blank.webp`), and the logo layer (`knit-ink.webp`) is uncovered only where the laser has passed, then held, faded and written again. The light is platinum silver (the colour chosen on `hero-demo-13/`) and leaves a soft glow of that colour behind the black logo.

Both circles on `hero-demo-12/` are borderless bubbles: the picture runs to the edge, marked only by a hair-thin bright edge, a faint soap-bubble sheen of colour around it, a small glint and a light shadow (`.glare`, `.miniglass`). `hero-demo-13/` is the complete homepage draft: `hero-demo-12/` (hero + story, unchanged apart from Add to cart / Buy now buttons) followed by plain sections in `<main class="rest">`: trust strip, the build, buy box (`#shop`: sock colour white/black, that sock's diamond colours, size, pack, quantity; the main product photos in `shop/` are the `assets/img/socks/single-*` shots with their callout graphics removed so every combination matches), reviews, delivery and returns, FAQ, last call and footer, plus a sticky buy bar and a cart badge. All copy, prices (GBP), delivery terms, material figures and reviews are placeholders for a UK brand; the reviews are labelled as samples on the page. The buttons only update the cart badge and show a message; cart and checkout are not connected. The page snaps only while the hero and story are on screen (`snap()` in the inline script).

`hero-demo-14/` to `hero-demo-17/` are four premium concepts of that homepage, each with its own buttons: 14 Atelier (bone paper, espresso ink, oxblood; square small-capital buttons), 15 Chrome (stone and graphite with liquid-metal accents), 16 Noir (the sections after the story turn deep bottle green with ivory type), 17 Haze (tone-on-tone lilac with aubergine ink; both buttons in one capsule). They share a quieter layout (hairlines instead of boxes, numbered sections, a running line instead of the trust strip) and premium copy with no thresholds, savings, badges or instalments. They are generated by `python3 tools/make_themes.py` from `hero-demo-13/index.html`: each folder holds only `index.html` and loads everything else from `/hero-demo-13/`, so edit 13 (or the script) and re-run instead of editing them by hand. `hero-demo-18/` is the Chrome concept with the build section replaced by a liquid-glass one (`tools/liquid_glass.py`): a glass lens dragged across four tabs really bends and magnifies what is under it (drawn per pixel on a canvas, so it works in every browser), and the sock photo travels to the detail under the lens.

`dev/` holds a debug page and is excluded from deploys (`.vercelignore`).

## QA
Every change is checked by a separate QA agent before it goes live or gets reported: `.claude/agents/site-qa.md` (its instructions) runs the kit in `qa/` — click-through flows (cart, checkout, configurator, nav), a screenshot tour on desktop / phone / no-WebGL, and a dead-scroll detector — then looks at every screenshot and returns PASS/FAIL with evidence. See `qa/README.md` to run it yourself. `qa/` and `.claude/` are excluded from deploys.

`buttons/` is a one-page chooser showing six button styles (A to F) for Add to cart / Buy now in the four theme colours; the chosen one is to be applied to the homepage concepts through `tools/make_themes.py`.

## hero-demo-19: weaving styles

The hero's opening weave in nine selectable styles (1 to 6: original, crisp loom, strung then woven, knit rows, cross-wound, stitch by stitch; 7 to 9 use thick visible yarn and tools: one thread fed from off stage, hand-knit on a bamboo needle, shuttle loom) for the client to choose from. Generated from `hero-demo-3/index.html` by `python3 tools/make_weaves.py` (adds a `uStyle` switch to the shader; embroidery is skipped). `?s=1..9` opens a given style. Do not hand-edit.

## hero-demo-20: the weave as real thread

Three takes on the opening weave (fine loom, knitted, strung then woven) drawn as real cotton thread: lit round strands in the sock's own colours with two soft shadows, no outlines and no drawn tools. Generated from `hero-demo-19/index.html` by `python3 tools/make_weaves2.py` (run `make_weaves.py` first). `?s=1..3` opens a style. Do not hand-edit.

## hero-demo-21: the real sock, woven

The approved hero (hero-demo-3, embroidery included) with a new opening weave made only of the real sock: every thread shows the sock photo's own pixels taken from where that thread comes to rest, and threads widen until they touch, so the finished cloth is the photo itself. No stand-in pattern and no cross-fade. Generated by `python3 tools/make_weave3.py` from `hero-demo-3/index.html`. Do not hand-edit.
