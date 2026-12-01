"""Bake the Written logo as machine embroidery.

Outputs (in the padded layout the sock shader expects: 6% padding each side), written to tools/emb/:
  emb-n.webp : tangent-space normal map (RGB) of the raised stitching
  emb-m.webp : R = script coverage, G = diamond coverage, B = stitch time (0..1)
  emb-d.webp : RG = thread direction (doubled angle, tangent space: x = +u, y = up the leg),
               B = thread brightness (dark between threads, a streak along each stitch's crown),
               A = occlusion (needle holes, grooves, and the shadow the stitching casts on the knit)
Copy emb-*.webp to assets/img/ and run tools/build_thread.py.
The script is satin: columns of packed threads across each stroke, slanted, with rounded shoulders.
The diamond follows the real embroidered product (and is bigger than the drawn logo's: DIA_K / DIA_DX /
DIA_DY, mirrored by EMB_DIA in assets/js/gl/sock.js): a narrow satin border with a pinked edge around a
recessed tatami fill of short, slightly bent stitches running steeply up to the right.
  pen.json   : the needle path in logo viewBox units with normalised times (it traces the drawn
               logo's diamond; the sock maps that part onto the embroidered one),
               plus preloader mask strokes (same order as the needle)
"""
import json, math, re, subprocess, heapq
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SVG = str(ROOT / 'assets' / 'logo-diamond.svg')
OUT = str(ROOT / 'tools' / 'emb') + '/'
VB_W, VB_H = 951.6, 407.8
W = 2560
PAD = 0.06
LW = W * (1 - 2 * PAD)
SC = LW / VB_W                       # px per viewBox unit
LH = VB_H * SC
H = int(round(LH + 2 * PAD * W))
OX, OY = PAD * W, (H - LH) / 2       # logo origin inside the padded canvas
rng = np.random.default_rng(7)

# ---------- rasterise the script (no diamond) and the diamond ----------
svg = open(SVG).read()
script_svg = re.sub(r'<path class="dia"[^>]*/>', '', svg).replace('fill="currentColor"', 'fill="#000"')
open(OUT + 'script.svg', 'w').write(script_svg)
subprocess.run(['rsvg-convert', '-w', str(int(round(LW))), '-b', 'white', OUT + 'script.svg', '-o', OUT + 'script_raw.png'], check=True)
raw = np.asarray(Image.open(OUT + 'script_raw.png').convert('L'), dtype=np.float32) / 255.0
cov_s = np.zeros((H, W), np.float32)
y0, x0 = int(round(OY)), int(round(OX))
cov_s[y0:y0 + raw.shape[0], x0:x0 + raw.shape[1]] = 1.0 - raw
mask_s0 = cov_s > 0.5
DIL = 7.0                                   # px of thread spread on each side (real satin is bolder than the vector)
d_out = ndi.distance_transform_edt(~mask_s0)
cov_s = np.where(mask_s0, 1.0, np.clip(DIL + 0.5 - d_out, 0, 1)).astype(np.float32)
mask_s = cov_s > 0.5

DIA_K, DIA_DX, DIA_DY = 2.15, 27.0, -3.0      # keep in step with EMB_DIA in assets/js/gl/sock.js
dia_v = np.array([[921.97, 184.06], [947.56, 209.66], [921.97, 235.25], [896.38, 209.66]]) * SC + [OX, OY]
dc = dia_v.mean(axis=0)
dia_v = dc + (dia_v - dc) * DIA_K + [DIA_DX * SC, DIA_DY * SC]   # the embroidered diamond is bigger than the vector one
dc = dia_v.mean(axis=0)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# diamond = |dx| + |dy| <= r (rotated square)
r_dia = abs(dia_v[1][0] - dc[0])
l1 = np.abs(xx + 0.5 - dc[0]) + np.abs(yy + 0.5 - dc[1])
cov_d = np.clip((r_dia - l1) / 1.2 + 0.5, 0, 1).astype(np.float32)
mask_d = cov_d > 0.5

# ---------- skeleton graph of the script ----------
sk = skeletonize(mask_s0)
dt_in = ndi.distance_transform_edt(mask_s)
lab, ncomp = ndi.label(mask_s, structure=np.ones((3, 3)))
pts = set(zip(*np.where(sk)))
NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
def nbrs(p):
    y, x = p
    return [(y + dy, x + dx) for dy, dx in NB if (y + dy, x + dx) in pts]
deg = {p: len(nbrs(p)) for p in pts}
nodes = {p for p in pts if deg[p] != 2}
seen, branches = set(), []
for nd in nodes:
    for q in nbrs(nd):
        if (nd, q) in seen: continue
        chain = [nd, q]; prev, cur = nd, q; seen.add((nd, q))
        while cur not in nodes:
            nxt = [r for r in nbrs(cur) if r != prev and r not in chain[-3:]]
            if not nxt: break
            prev, cur = cur, nxt[0]; chain.append(cur)
        seen.add((cur, chain[-2]))
        branches.append(chain)
uniq = {}
for c in branches:
    key = tuple(sorted([c[0], c[-1]])) + (len(c),)
    if key not in uniq: uniq[key] = c
def clen(c): return sum(math.hypot(c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1]) for i in range(len(c) - 1))
branches = [c for c in uniq.values() if not (clen(c) < 8 and (deg[c[0]] == 1 or deg[c[-1]] == 1)) and clen(c) >= 3]
print('branches', len(branches), 'components', ncomp)

# ---------- needle path: DFS with smooth continuation, jumps when stuck ----------
adj = {}
for bi, c in enumerate(branches):
    adj.setdefault(c[0], []).append((bi, 0)); adj.setdefault(c[-1], []).append((bi, 1))
def direction(c, from_end):
    seq = c if from_end == 0 else c[::-1]
    a, b = np.array(seq[0], float), np.array(seq[min(8, len(seq) - 1)], float)
    v = b - a; n = np.linalg.norm(v) or 1; return v / n
used = [False] * len(branches)
order = []          # (branch index, reversed?)
def comp_of(bi): return lab[branches[bi][0]]
comps = sorted({comp_of(i) for i in range(len(branches))}, key=lambda c: -sum(1 for i in range(len(branches)) if comp_of(i) == c))
main = comps[0]
# component order: main script, then the small i-dot, then the underline flourish
others = sorted(comps[1:], key=lambda c: sum(clen(branches[i]) for i in range(len(branches)) if comp_of(i) == c))
comp_order = [main] + others
for comp in comp_order:
    cands = [p for p in adj if lab[p] == comp and deg.get(p, 0) == 1] or [p for p in adj if lab[p] == comp]
    node = min(cands, key=lambda p: (p[0], p[1])) if comp == main else min(cands, key=lambda p: p[1])  # W starts at its top
    incoming = None
    while True:
        opts = [(bi, e) for bi, e in adj.get(node, []) if not used[bi]]
        if not opts:
            # jump to the nearest node in this component that still has undrawn branches
            rest = [p for p in adj if lab[p] == comp and any(not used[bi] for bi, _ in adj[p])]
            if not rest: break
            node = min(rest, key=lambda p: (p[1] // 60, (p[0] - node[0]) ** 2 + (p[1] - node[1]) ** 2))
            incoming = None
            order.append(('jump', node))
            continue
        # write left to right: take the branch that stays furthest left, smooth turns break ties
        maxx = lambda o: max(p[1] for p in branches[o[0]])
        smooth_ = lambda o: float(np.dot(direction(branches[o[0]], o[1]), incoming)) if incoming is not None else 0.0
        bi, e = min(opts, key=lambda o: (round(maxx(o) / 40), -smooth_(o)))
        used[bi] = True
        c = branches[bi] if e == 0 else branches[bi][::-1]
        order.append(('draw', bi, e))
        node = c[-1]
        a, b = np.array(c[max(0, len(c) - 9)], float), np.array(c[-1], float)
        v = b - a; incoming = v / (np.linalg.norm(v) or 1)
# timings: drawing at constant speed, a jump costs a fixed short hop
JUMP = 60.0   # px of "time"
tcur = 0.0
first_t = {}
pen = []      # (x, y, t, drawing?)
for item in order:
    if item[0] == 'jump':
        tcur += JUMP; y, x = item[1]; pen.append((x, y, tcur, 0)); continue
    _, bi, e = item
    c = branches[bi] if e == 0 else branches[bi][::-1]
    for k, p in enumerate(c):
        if k: tcur += math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1])
        first_t.setdefault(p, tcur)
        pen.append((p[1], p[0], tcur, 1))
T_SCRIPT = tcur
T_TOTAL = T_SCRIPT * 1.12        # the diamond takes the last ~11%
print('pen length px', round(T_SCRIPT))

# per-skeleton-pixel tangent, arc length (per branch) and time
sk_t = {}; sk_arc = {}; sk_bid = {}
for bi, c in enumerate(branches):
    acc = 0.0
    for k, p in enumerate(c):
        if k: acc += math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1])
        a = np.array(c[max(0, k - 11)], float); b = np.array(c[min(len(c) - 1, k + 11)], float)
        v = b - a; n = np.linalg.norm(v) or 1
        sk_t[p] = v / n; sk_arc[p] = acc; sk_bid[p] = bi
skel_img = np.zeros((H, W), bool)
for p in sk_t: skel_img[p] = True
_, (iy, ix) = ndi.distance_transform_edt(~skel_img, return_indices=True)

# ---------- satin for the script: a raised column of tightly packed threads ----------
# Heights are in texture pixels (2252 px ≈ the logo's width), so the normals come out of the gradient directly.
PITCH = 11.0                      # px between threads along the stroke
SLANT = math.tan(math.radians(28))
sk_ty = np.zeros((H, W), np.float32); sk_tx = np.zeros((H, W), np.float32)
sk_ar = np.zeros((H, W), np.float32); sk_bi = np.zeros((H, W), np.int32); sk_tm = np.zeros((H, W), np.float32)
for p, t in sk_t.items():
    sk_ty[p] = t[0]; sk_tx[p] = t[1]; sk_ar[p] = sk_arc[p]; sk_bi[p] = sk_bid[p]; sk_tm[p] = first_t.get(p, 0.0)
ty, tx, arc, bid, tim = sk_ty[iy, ix], sk_tx[iy, ix], sk_ar[iy, ix], sk_bi[iy, ix], sk_tm[iy, ix]
dy = yy - iy.astype(np.float32); dx = xx - ix.astype(np.float32)
across = dx * (-ty) + dy * tx            # signed distance from the skeleton
halfw = np.maximum(dt_in[iy, ix], 1.0).astype(np.float32)
along_off = dx * tx + dy * ty                                          # (keeps the phase continuous inside each skeleton cell)
phase = (arc + along_off + across * SLANT) / PITCH
thread_id = np.floor(phase)
f = phase - thread_id
h_rand = (np.sin(thread_id * 12.9898 + bid * 78.233) * 43758.5453) % 1.0
# the column's profile comes from the distance to its edge (continuous where strokes meet):
# rounded shoulders R0 wide, then a gently domed crown
dist_e = ndi.distance_transform_edt(mask_s).astype(np.float32) - 0.5 + np.clip(cov_s, 0, 1) * 0.5
R0 = 12.0
dome = np.sqrt(np.clip(1 - (1 - np.clip(dist_e / R0, 0, 1)) ** 2, 0, 1))
crown = np.clip(ndi.gaussian_filter(dist_e, 4.0) / 34.0, 0, 1)
thr = np.power(np.clip(1 - (2 * f - 1) ** 2, 0, 1), 0.3)               # flat-topped threads, narrow grooves between
cs = np.clip(cov_s * 1.4, 0, 1)
H_S = 15.0                                                            # px: the column's crown
h_s = (H_S * dome * (0.86 + 0.14 * crown) - 1.6 * (1 - thr) * dome) * cs
# thread direction in image space (x right, y down): across the stroke, slanted back along it
dir_sx = -ty - SLANT * tx; dir_sy = tx - SLANT * ty
bright_s = np.clip(0.6 + 0.2 * thr + 0.12 * (h_rand - 0.5) - 0.12 * (1 - dome), 0, 1)

# ---------- the diamond: a smooth satin border with a pinked edge around a textured tatami fill ----------
S2 = math.sqrt(2)
ux, uy = xx + 0.5 - dc[0], yy + 0.5 - dc[1]
sx, sy = np.where(ux >= 0, 1.0, -1.0), np.where(uy >= 0, 1.0, -1.0)
edge_dir_x, edge_dir_y = -sy / S2, sx / S2                 # along the nearest edge
along_edge = ux * edge_dir_x + uy * edge_dir_y
EDGE = r_dia * S2                                         # edge length
d_str = (r_dia - l1) / S2                                 # inward distance to the straight outer edge
# border: stitches run across the column, PB apart; every other one reaches a little further out (pinked edge)
PB = 3.9
ph_b = along_edge / PB; id_b = np.floor(ph_b); fb = ph_b - id_b
eid = (sx > 0) * 1.0 + (sy > 0) * 2.0
rb = (np.sin((id_b * 3.17 + eid * 17.3) * 12.9898) * 43758.5453) % 1.0
ZZ = 2.1
tooth = ZZ * np.abs(((along_edge / (2 * PB)) % 1.0) * 2 - 1)
d_edge = d_str + tooth - 0.5 * ZZ                         # inward distance to the pinked edge
cov_d = np.clip(d_edge + 0.5, 0, 1).astype(np.float32)
mask_d = cov_d > 0.5
BW = 0.068 * EDGE                                         # border column width
ab = np.clip(d_edge / np.maximum(BW + tooth - 0.5 * ZZ, 1.0), 0, 1)   # 0 at the outer edge → 1 at the inner edge
# the column rises steeply off the knit at the pinked edge and comes down onto the fill on its inner side
prof_b = np.where(ab < 0.5, np.sqrt(np.clip(1 - (1 - 2 * ab) ** 6, 0, 1)), 0.7 + 0.3 * np.sqrt(np.clip(1 - (2 * ab - 1) ** 6, 0, 1)))
thr_b = np.power(np.clip(1 - (2 * fb - 1) ** 2, 0, 1), 0.4)
H_B, H_F = 12.0, 9.0                                      # px: border crown, fill crown (the fill sits lower)
h_border = H_B * prof_b * (0.9 + 0.1 * thr_b) * (0.97 + 0.06 * rb)
# fill: rows of short stitches running steeply (rising to the right), staggered, each a few degrees off
ANG = math.radians(-64)                                   # image y points down
fx, fy = math.cos(ANG), math.sin(ANG)
# real rows are never ruler-straight: bend them a little with a smooth random warp
wn = rng.standard_normal((2, H // 16 + 2, W // 16 + 2)).astype(np.float32)
wu = ndi.zoom(ndi.gaussian_filter(wn[0], 1.2), 16, order=3)[:H, :W]
wv = ndi.zoom(ndi.gaussian_filter(wn[1], 1.2), 16, order=3)[:H, :W]
wu *= 3.2 / (wu.std() + 1e-6); wv *= 3.2 / (wv.std() + 1e-6)
along_f = (ux + wu) * fx + (uy + wv) * fy; across_f = -(ux + wu) * fy + (uy + wv) * fx
RS = 9.0                                                  # one row of stitching (one thread wide)
row = across_f / RS; rid = np.floor(row).astype(np.int32); fr = (row - rid).astype(np.float32)
SL = 40.0                                                 # mean stitch length
fs = np.zeros((H, W), np.float32); sidx = np.zeros((H, W), np.int32)
box = (np.abs(ux) < r_dia + 6) & (np.abs(uy) < r_dia + 6)
for k in np.unique(rid[box]):
    m_ = box & (rid == k)
    rk = np.random.default_rng(1009 + int(k) * 7919 % 100003)
    off = rk.random() * SL
    lens = SL * (0.65 + 0.7 * rk.random(64))
    pos = -2.0 * r_dia - off + np.concatenate([[0.0], np.cumsum(lens)])
    a = along_f[m_]
    j = np.clip(np.searchsorted(pos, a, side='right') - 1, 0, len(pos) - 2)
    fs[m_] = (a - pos[j]) / (pos[j + 1] - pos[j]); sidx[m_] = j
def h2(a, b, sd): return (np.sin(a * 12.9898 + b * 78.233 + sd) * 43758.5453) % 1.0
rs1, rs2, rs3 = h2(rid, sidx, 0.0), h2(rid, sidx, 1.7), h2(rid, sidx, 4.1)
pa = np.power(np.clip(np.sin(np.pi * fs), 0, 1), 0.6)     # each stitch arches between its two needle holes
pc = np.sqrt(np.clip(1 - (2 * fr - 1) ** 2, 0, 1))         # round thread across the row
gro = np.exp(-((d_str - BW) ** 2) / (2 * 2.2 ** 2))       # the border's inner edge pulls the fill down
rrow = (np.sin(rid * 91.7) * 43758.5453) % 1.0
puff = 1 - np.clip(l1 / r_dia, 0, 1) ** 2                 # the underlay puffs the middle of the fill up a little
h_fill = (H_F * (0.68 + 0.32 * pc) * (0.55 + 0.45 * pa) * (0.9 + 0.2 * rs1) + 3.5 * puff) * (1 - 0.6 * gro)
in_b = d_str < BW
h_d = np.where(in_b, np.maximum(h_border, h_fill * (d_str > BW - 1.5)), h_fill) * np.clip(cov_d * 1.4, 0, 1)
jit = (rs2 - 0.5) * 0.24
dir_dx = np.where(in_b, sx / S2, np.cos(ANG + jit)); dir_dy = np.where(in_b, sy / S2, np.sin(ANG + jit))
# deep colour between the threads, a bright streak along the crown of each stitch (the light catching it)
b_fill = 0.16 + 0.62 * pc ** 3 * pa ** 1.5 * (0.55 + 0.6 * rs3) + 0.08 * (rrow - 0.5) - 0.12 * gro
b_border = 0.36 + 0.28 * thr_b ** 2 * prof_b + 0.08 * (rb - 0.5)
bright_d = np.clip(np.where(in_b & (h_border >= h_fill), b_border, b_fill), 0, 1)

# ---------- combine, normals ----------
height_px = ndi.gaussian_filter(np.maximum(h_s, h_d), 0.6)
gy, gx = np.gradient(height_px)
n = np.dstack([-gx, gy, np.ones_like(gx)])              # image x right, y up
n /= np.linalg.norm(n, axis=2, keepdims=True)
nimg = ((n * 0.5 + 0.5) * 255).round().astype(np.uint8)
Image.fromarray(nimg, 'RGB').save(OUT + 'emb-n.webp', quality=92, method=6)
height = height_px / H_S                                 # (previews)

# stitch time: script by needle order, diamond swept left → right at the end
t_s = np.where(cov_s > 0.02, tim / T_TOTAL, 0)
t_d = (T_SCRIPT + (ux + r_dia) / (2 * r_dia) * (T_TOTAL - T_SCRIPT) * 0.95) / T_TOTAL
B = np.where(cov_d > 0.02, t_d, t_s)
# spread each stitch time outward so filtered edges never read as "already stitched"
ink = (cov_s > 0.02) | (cov_d > 0.02)
_, (niy, nix) = ndi.distance_transform_edt(~ink, return_indices=True)
B = B[niy, nix]
B = np.clip(B, 0, 1)
m = np.dstack([cov_s, cov_d, B])
mimg = (np.clip(m, 0, 1) * 255).round().astype(np.uint8)
Image.fromarray(mimg, 'RGB').save(OUT + 'emb-m.webp', lossless=True, method=6)

# ---------- thread direction, brightness, occlusion ----------
is_d = cov_d > cov_s
ddx = np.where(is_d, dir_dx, dir_sx); ddy = np.where(is_d, dir_dy, dir_sy)
# image (x right, y down) → tangent space (x = +u = image left, y = up the leg = image up)
tu, tv = -ddx, -ddy
th2 = 2 * np.arctan2(tv, tu)
covm = np.clip(np.maximum(cov_s, cov_d) * 1.4, 0, 1)
c2, s2 = np.cos(th2), np.sin(th2)
# the script's thread direction comes from the nearest skeleton branch, which jumps where branches meet;
# soften it (doubled-angle average inside the script) so the sheen turns with the stroke instead of in facets
ws = ndi.gaussian_filter(cov_s, 5.0) + 1e-4
c2s = ndi.gaussian_filter(c2 * cov_s, 5.0) / ws; s2s = ndi.gaussian_filter(s2 * cov_s, 5.0) / ws
ls = np.sqrt(c2s ** 2 + s2s ** 2) + 1e-6
c2 = np.where(is_d, c2, c2s / ls); s2 = np.where(is_d, s2, s2s / ls)
dir_r = 0.5 + 0.5 * c2 * covm; dir_g = 0.5 + 0.5 * s2 * covm
bright = np.where(is_d, bright_d, bright_s) * covm + 0.5 * (1 - covm)
cav = np.clip((ndi.gaussian_filter(height_px, 3.0) - height_px) / 6.0, 0, 1)   # needle holes, grooves, the border's inner edge
body = np.maximum(cov_s, cov_d)
shadow = ndi.shift(ndi.gaussian_filter(body, 6.0), (4.5, 0.0), order=1)   # the stage's key light is above
ao = (1 - 0.55 * cav) * (1 - 0.5 * np.clip(shadow * (1 - body) * 1.6, 0, 1))
d_img = np.dstack([dir_r, dir_g, bright, ao])
Image.fromarray((np.clip(d_img, 0, 1) * 255).round().astype(np.uint8), 'RGBA').save(OUT + 'emb-d.webp', quality=90, alpha_quality=95, method=6)

# ---------- needle path for the page (viewBox units, normalised time) ----------
pv = []
last = None
for x, y, t, d in pen:
    vx, vy = (x - OX) / SC, (y - OY) / SC
    if last and d and last[3] and math.hypot(vx - last[0], vy - last[1]) < 1.6: continue
    pv.append([round(vx, 1), round(vy, 1), round(t / T_TOTAL, 4), d]); last = (vx, vy, t, d)
# diamond: trace its outline at the end
DIA0 = np.array([[921.97, 184.06], [947.56, 209.66], [921.97, 235.25], [896.38, 209.66]])   # the drawn logo's diamond
for k in range(5):
    vx, vy = DIA0[(k + 3) % 4]
    pv.append([round(vx, 1), round(vy, 1), round((T_SCRIPT + (T_TOTAL - T_SCRIPT) * k / 4) / T_TOTAL, 4), 1])
# preloader mask strokes in needle order
strokes = []
for item in order:
    if item[0] != 'draw': continue
    _, bi, e = item
    c = branches[bi] if e == 0 else branches[bi][::-1]
    L = clen(c)
    simp = [c[0]] + c[1:-1:3] + [c[-1]]
    width = 2 * max(dt_in[p] for p in c) + 6
    strokes.append({'d': 'M' + ' L'.join(f'{(p[1] - OX) / SC:.1f} {(p[0] - OY) / SC:.1f}' for p in simp),
                    'len': round(L / SC, 1), 'w': round(width / SC, 1),
                    't0': round(first_t[c[0]] / T_TOTAL, 4), 't1': round(first_t[c[-1]] / T_TOTAL, 4)})
json.dump({'pen': pv, 'strokes': strokes, 'tScript': round(T_SCRIPT / T_TOTAL, 4)}, open(OUT + 'pen.json', 'w'), separators=(',', ':'))
print('pen points', len(pv), 'strokes', len(strokes), 'size', W, H)
# previews
prev = (np.clip(height, 0, 1) * 255).astype(np.uint8)
Image.fromarray(prev).save(OUT + 'height_prev.png')

# lit preview (white knit background, black thread, blue diamond)
L = np.array([-0.45, 0.55, 0.7]); L /= np.linalg.norm(L)
V = np.array([0, 0, 1.0]); Hh = (L + V) / np.linalg.norm(L + V)
ndl = np.clip((n * L).sum(axis=2), 0, 1); spec = np.clip((n * Hh).sum(axis=2), 0, 1) ** 40
base = np.ones((H, W, 3)) * 0.92
ink = np.array([0.02, 0.02, 0.025]); blue = np.array([0.05, 0.12, 0.65])
col = base * (1 - cov_s[..., None]) + ink * cov_s[..., None]
col = col * (1 - cov_d[..., None]) + blue * cov_d[..., None]
col = col * (0.72 + 0.56 * bright[..., None] * covm[..., None] + (1 - covm[..., None]) * 0.28) * ao[..., None]
lit = col * (0.25 + 0.85 * ndl[..., None]) + 0.55 * spec[..., None] * np.maximum(cov_s, cov_d)[..., None]
Image.fromarray((np.clip(lit, 0, 1) * 255).astype(np.uint8)).save(OUT + 'lit_prev.png')

def rdp(P, eps):
    if len(P) < 3: return P
    a, b = np.array(P[0][:2], float), np.array(P[-1][:2], float)
    ab = b - a; Ln = math.hypot(*ab) or 1e-9
    d = [abs(ab[0] * (p[1] - a[1]) - ab[1] * (p[0] - a[0])) / Ln for p in P[1:-1]]
    i = int(np.argmax(d)) + 1
    if d[i - 1] > eps: return rdp(P[:i + 1], eps)[:-1] + rdp(P[i:], eps)
    return [P[0], P[-1]]
runs, cur = [], []
for p in pv:
    if p[3] == 0:
        if cur: runs.append(cur); cur = []
        runs.append([p]); continue
    cur.append(p)
if cur: runs.append(cur)
compact = []
for r in runs:
    compact += rdp(r, 0.35) if len(r) > 2 else r
json.dump({'pen': compact, 'tScript': round(T_SCRIPT / T_TOTAL, 4)}, open(OUT + 'pen.min.json', 'w'), separators=(',', ':'))
print('compact pen points', len(compact))

# stitch-order preview
import matplotlib
order_img = (np.clip(B, 0, 1) * 255).astype(np.uint8)
cm = matplotlib.colormaps['viridis'](order_img / 255.0)[..., :3]
cm = cm * np.maximum(cov_s, cov_d)[..., None] + (1 - np.maximum(cov_s, cov_d)[..., None])
Image.fromarray((cm * 255).astype(np.uint8)).resize((1280, 636)).save(OUT + 'order_prev.png')
