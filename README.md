# Written — website prototype

3D interactive prototype for **Written** (underwear & socks). Static site, no build step, no libraries — deploys straight to Vercel from `main`.

## What's in it
- **Hero** — real-time 3D blue diamond (WebGL, `assets/js/diamond.js`) with floating products that react to mouse and scroll.
- **Product focus** — big product name, tilt/drag viewer, sizes, quantity, add to cart, motion-blur product switching.
- **Try the look** — model lineup; tap one to bring it forward and shop what's in it.
- **Signed.** — scroll-driven statement section.
- **Details** — embroidery close-ups with 3D tilt.
- **Collection** — quick add with size select.
- **Cart drawer + demo checkout** — details → delivery → review → confirmation. **No payments are taken**; Stripe/PayPal come in the development phase.

## Editing
- Products, prices, currency, delivery options: top of `assets/js/app.js` (`CURRENCY`, `SHIPPING`, `PRODUCTS`, `LOOKS`).
- Colours and fonts: top of `assets/css/style.css` (`:root`).
- Images: `assets/img/` (cut-outs were made from the client's photos; swap in studio product shots on white for best results).
- Size guide numbers are placeholders (`index.html`, `#sizeGuide`).
