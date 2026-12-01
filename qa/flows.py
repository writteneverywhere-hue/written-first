"""Functional checks: the things a visitor clicks. Each check is PASS/FAIL with a detail line.

  python3 qa/flows.py [desktop|phone]     (default: both)
Outputs qa/out/flows_<device>.json and screenshots qa/out/flows/<device>_*.png
Uses obviously fake test data in the demo checkout (nothing is sent anywhere).
"""
import asyncio, os, sys
from playwright.async_api import async_playwright
from qa_lib import OUT, run, launch, open_site, section_box, scroll_to, write_json

SHOTS = os.path.join(OUT, 'flows')
THREAD_MAX_PX = 120          # the thread cursor must stay short (client request, Dec 2026)


class Checks:
    def __init__(self, device):
        self.device, self.items = device, []

    def add(self, name, ok, detail=''):
        self.items.append({'check': name, 'pass': bool(ok), 'detail': str(detail)})
        print(f"  {'PASS' if ok else 'FAIL'}  {name}  {detail}")


async def wait_scroll_settle(page, timeout=8000):
    last, still = None, 0
    for _ in range(timeout // 200):
        y = await page.evaluate('scrollY')
        still = still + 1 if y == last else 0
        if still >= 3:
            return y
        last = y
        await page.wait_for_timeout(200)
    return last


async def in_view(page, sel):
    return await page.evaluate("""sel => { const r = document.querySelector(sel).getBoundingClientRect();
      return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.3; }""", sel)


async def flows(device):
    os.makedirs(SHOTS, exist_ok=True)
    C = Checks(device)
    errors = []
    async with async_playwright() as p:
        browser = await launch(p)
        ctx, page = await open_site(browser, device, 'fast', errors)
        shot = lambda n: page.screenshot(path=os.path.join(SHOTS, f'{device}_{n}.png'))

        # 1 · thread cursor
        t = await page.evaluate("({ len: window.WrittenThread && window.WrittenThread.length, signed: window.WrittenThread && window.WrittenThread.signDone })")
        C.add('thread cursor is short', t['len'] is not None and t['len'] <= THREAD_MAX_PX, f"{t['len']}px (max {THREAD_MAX_PX})")
        C.add('loading signature finished', t['signed'] is True)
        if device == 'desktop':
            # photograph the thread: move the mouse in an arc over the hero, then capture around the needle
            for i in range(14):
                await page.mouse.move(620 + i * 22, 380 + (i % 4) * 9)
                await page.wait_for_timeout(60)
            await page.wait_for_timeout(1200)
            await page.screenshot(path=os.path.join(SHOTS, f'{device}_thread_cursor.png'), clip={'x': 760, 'y': 300, 'width': 360, 'height': 300})

        # 2 · nav links land on their sections (desktop nav; phones use the same anchors)
        if device == 'desktop':
            for label, sel in [('Pouch', '#pouch'), ('Lookbook', '#look'), ('Colours', '#signed'), ('Shop', '#shop'), ('Socks', '#sock')]:
                await page.click(f'nav.nav__links a[href="{sel}"]')
                await wait_scroll_settle(page)
                C.add(f'nav “{label}” scrolls to {sel}', await in_view(page, sel))

        # 3 · configurator: every thread colour, the logo side faces you, then the black sock
        b = await section_box(page, '#sock')
        await scroll_to(page, b['top'] + b['pinned'] * 0.995)
        await page.wait_for_timeout(3500)
        C.add('configurator panel shows at the end of the sock story', await page.evaluate("document.querySelector('#sockBuy').classList.contains('is-on')"))
        threads = await page.evaluate("[...document.querySelectorAll('#sockThreads [data-thread]')].map(b => b.dataset.thread)")
        C.add('thread swatches present', len(threads) >= 3, ', '.join(threads))
        current = await page.evaluate('window.__written.scenes.sock.sock.userData.thread')
        others = [t for t in threads if t != current]
        for k in others[:2] + [current]:          # two new colours, then back to the default
            await page.click(f'#sockThreads [data-thread="{k}"]')
            await page.wait_for_timeout(600)
            st = await page.evaluate("""() => { const s = window.__written.scenes.sock;
              return { thread: s.sock.userData.thread, base: s.sock.userData.base, hold: s.state.focusHold, name: document.querySelector('#sockThreadName').textContent,
                       real: document.querySelector('#sockReal').getAttribute('src') }; }""")
            C.add(f'pick {k}: sock, label and photo update', st['thread'] == k and k.replace('-', ' ').split()[0].lower() in st['name'].lower() and k in st['real'],
                  f"thread={st['thread']} label={st['name']} photo={st['real'].split('/')[-1]}")
            C.add(f'pick {k}: camera glides onto the logo', st['hold'] > 0, f"focusHold={st['hold']:.2f}")
        await page.wait_for_timeout(1500)
        await shot('colour_closeup')
        # the logo side faces the camera: the logo point is nearer the camera than the sock's centre
        facing = await page.evaluate("""() => { const s = window.__written.scenes.sock, V = s.sock.position.constructor;
          const cam = s.view.camera.position, c = new V(), logo = s.sock.userData.embPoint(470, 205, new V());
          s.sock.getWorldPosition(c); return logo.distanceTo(cam) < c.distanceTo(cam); }""")
        C.add('logo + diamond side faces the viewer after a colour change', facing)
        await page.click('#sockBase [data-base="black"]')
        await page.wait_for_timeout(1200)
        st = await page.evaluate("({ base: window.__written.scenes.sock.sock.userData.base, swatches: document.querySelectorAll('#sockThreads [data-thread]').length })")
        C.add('switch to the black sock', st['base'] == 'black' and st['swatches'] >= 3, st)
        await page.click('#sockBase [data-base="white"]')
        await page.wait_for_timeout(600)

        # 4 · cart + demo checkout
        before = int(await page.text_content('#cartCount') or 0)
        await page.click('#sockAdd')
        await page.wait_for_timeout(900)
        after = int(await page.text_content('#cartCount') or 0)
        C.add('“Add 3 pairs to cart” adds to the cart', after == before + 1, f'{before} → {after}')
        cart_open = await page.evaluate("document.querySelector('#cart').getAttribute('aria-hidden') === 'false'")
        if not cart_open:
            await page.click('#cartBtn'); await page.wait_for_timeout(700)
        C.add('cart drawer lists the item', await page.evaluate("document.querySelectorAll('#cartBody > *').length > 0"))
        await shot('cart')
        await page.click('#checkoutBtn'); await page.wait_for_timeout(700)
        C.add('checkout opens', await page.evaluate("!document.querySelector('#checkout').hidden"))
        await page.click('#coDetails button[type=submit]'); await page.wait_for_timeout(300)
        C.add('empty details are rejected', await page.evaluate("document.querySelectorAll('#coDetails .invalid').length > 0"))
        for name, val in [('email', 'qa@example.com'), ('first', 'Test'), ('last', 'Order'), ('address', '1 Test Street'), ('city', 'Lahore'), ('zip', '54000'), ('phone', '03000000000')]:
            await page.fill(f'#coDetails input[name="{name}"]', val)
        await page.click('#coDetails button[type=submit]'); await page.wait_for_timeout(400)
        C.add('details → delivery step', await page.evaluate("!document.querySelector('#coDelivery').hidden"))
        await page.click('#coDelivery button[type=submit]'); await page.wait_for_timeout(400)
        C.add('delivery → review step', await page.evaluate("!document.querySelector('#coReview').hidden"))
        await page.click('#placeOrder'); await page.wait_for_timeout(500)
        order = await page.text_content('#orderNo')
        C.add('demo order placed with an order number', bool(order and order.startswith('#WR-')), order)
        await shot('order_done')
        await page.click('#coFinish'); await page.wait_for_timeout(500)
        C.add('checkout closes and the cart empties', await page.evaluate("document.querySelector('#checkout').hidden && document.querySelector('#cartCount').textContent.trim() === '0'"))

        # 5 · lookbook “Shop this”, colours chips, newsletter
        lb = await section_box(page, '#look')
        await scroll_to(page, lb['top'] + lb['pinned'] * 0.3); await page.wait_for_timeout(1800)
        await page.click('#lookShop'); await wait_scroll_settle(page)
        C.add('lookbook “Shop this” goes to the shop', await in_view(page, '#shop'))
        sg = await section_box(page, '#signed')
        await scroll_to(page, sg['top'] + 10); await page.wait_for_timeout(1500)
        chips = await page.evaluate("[...document.querySelectorAll('#threadChips [data-thread]')].map(c => c.dataset.thread)")
        if len(chips) > 2:
            await page.click(f'#threadChips [data-thread="{chips[2]}"]'); await page.wait_for_timeout(700)
            label = await page.text_content('#signedColour')
            C.add('colours chip changes the colour', chips[2].split('-')[0].lower() in label.lower(), f'{chips[2]} → {label}')
        else:
            C.add('colours chips present', False, chips)
        await page.evaluate("document.querySelector('#newsForm').scrollIntoView({block: 'center'})"); await page.wait_for_timeout(400)
        await page.fill('#newsForm input[type=email]', 'qa@example.com')
        await page.click('#newsForm button[type=submit]'); await page.wait_for_timeout(300)
        C.add('newsletter form confirms (demo)', 'demo' in (await page.text_content('#newsMsg') or '').lower())

        await ctx.close(); await browser.close()
    C.add('no console errors', not errors, '; '.join(errors[:5]))
    write_json(f'flows_{device}.json', {'device': device, 'checks': C.items, 'errors': errors})
    return C.items


async def main(devs):
    for d in devs:
        print(d)
        await flows(d)


if __name__ == '__main__':
    run(main(sys.argv[1:] or ['desktop', 'phone']))
