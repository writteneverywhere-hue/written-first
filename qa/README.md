# QA kit

Every change to the site is checked by a separate QA agent before it's pushed live or reported to the user. The agent's instructions are in `.claude/agents/site-qa.md`. This folder holds the tools it uses, and you can run them yourself too.

Everything runs locally in Chrome on a software GPU: no graphics card needed, nothing touches the live site. Results go to `qa/out/`, which is never deployed.

| Step | Command (from `qa/`) | What it checks | Output |
|---|---|---|---|
| Click-through | `python3 flows.py desktop` / `phone` | Thread-cursor length, nav links, the configurator (every colour, logo side faces you, black sock), cart, demo checkout (fake test data), lookbook “Shop this”, colour chips, newsletter, console errors | `out/flows_<device>.json`, `out/flows/*.png` |
| Screenshot tour | `python3 tour.py desktop` / `phone` / `nogl` | Every section, and every chapter of the sock story; `nogl` is the flat fallback for browsers without WebGL | `out/tour_<device>.png` (contact sheet), `out/tour/*.png` |
| Dead scroll | `python3 dead_scroll.py desktop` / `phone` | Steps through each pinned section and flags stretches where scrolling changes nothing (idle motion is frozen with `?still`) | `out/dead_scroll_<device>.png` (filmstrip), `.json` |
| Report | `python3 report.py` | Collects the above into one page | `out/report.md` |

Each step takes 2–8 minutes. Use `QA_PORT=8790 …` if port 8765 is busy, and `QA_QUERY='theme=maroon&legs=0' …` to test a theme preview link.

Requirements: Python 3 with `playwright` and `Pillow`, plus Chrome (`/usr/bin/google-chrome`) or Playwright's Chromium.

Test hooks in the site (harmless in production):
- `?fast`: skips the intro timing.
- `?still`: freezes idle motion.
- `?nogl`: forces the flat fallback.
- `window.__written.sockP`: the sock story's scroll map.
- `WrittenThread.length`: the thread length in px.
