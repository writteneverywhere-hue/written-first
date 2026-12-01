"""Make the black single-sock mockup for every black-sock thread colour.

The client's black mockup only exists with the Gun Metallic diamond
(assets/img/socks/single-black-gun-metallic.webp). This recolours just its three
diamonds (on the sock, in the zoom circle, in the swatch) to each other thread
colour, keeping the photo's own shading, so the shop card swaps the diamond
colour only — like the white card.

  python3 tools/recolour_black_singles.py
"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'img' / 'socks' / 'single-black-gun-metallic.webp'
# diamond corners (top, right, bottom, left) in source pixels
DIAMONDS = [
    [(486.3, 280.1), (499.7, 291.8), (488.4, 305.3), (476.2, 293.0)],   # on the sock
    [(800.9, 232.6), (822.0, 251.7), (802.2, 273.3), (783.1, 253.3)],   # zoom circle
    [(722.5, 433.8), (776.3, 488.0), (722.5, 541.3), (670.0, 488.8)],   # swatch
]
# average diamond colour in the client's black-sock close-ups (sRGB), how bright it reads
TARGETS = {
    'classic-white': (228, 228, 226),
    'red': (176, 30, 50),
    'deep-sapphire': (36, 60, 160),
    'custom': (126, 156, 141),
}


def to_lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def to_srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)


def mask_for(size, polys, ss=4):
    m = Image.new('L', (size[0] * ss, size[1] * ss), 0)
    d = ImageDraw.Draw(m)
    for p in polys:
        d.polygon([(x * ss, y * ss) for x, y in p], fill=255)
    return np.asarray(m.resize(size, Image.LANCZOS), dtype=np.float32) / 255.0


src = Image.open(SRC).convert('RGB')
rgb = to_lin(np.asarray(src, dtype=np.float32) / 255.0)
Y = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
out_masks = [mask_for(src.size, [p]) for p in DIAMONDS]
for t, c in TARGETS.items():
    tgt = to_lin(np.array(c, np.float32) / 255.0)
    res = rgb.copy()
    for pm in out_masks:
        core = pm > 0.99
        ref = float(np.mean(Y[core]))
        k = (Y / ref)[..., None]                                  # the photo's own shading, relative to the diamond's mean
        col = tgt[None, None, :] * k
        hi = float(np.percentile(Y[core], 92))
        spec = np.clip((Y - hi) / max(1e-4, float(Y[core].max()) - hi), 0, 1)[..., None] ** 1.5
        col = col * (1 - 0.45 * spec) + 0.45 * spec * np.maximum(col.max(axis=2, keepdims=True), Y[..., None])
        res = res * (1 - pm[..., None]) + np.clip(col, 0, 1) * pm[..., None]
    img = Image.fromarray((np.clip(to_srgb(res), 0, 1) * 255).round().astype(np.uint8), 'RGB')
    dst = SRC.with_name(f'single-black-{t}.webp')
    img.save(dst, quality=88, method=6)
    print('wrote', dst.name)
