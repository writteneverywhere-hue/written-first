"""Bake the Written logo as machine embroidery.

Outputs (in the padded layout the sock shader expects: 6% padding each side):
  emb-n.webp : tangent-space normal map (RGB) of raised satin stitching
  emb-m.webp : R = script coverage, G = diamond coverage, B = stitch time (0..1)
  pen.json   : the needle path in logo viewBox units with normalised times,
               plus preloader mask strokes (same order as the needle)
"""
import json, math, re, subprocess, heapq
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

SVG = '/home/claude/written-first/assets/logo-diamond.svg'
OUT = '/tmp/work/emb/'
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
DIL = 6.5                                   # px of thread spread on each side
d_out = ndi.distance_transform_edt(~mask_s0)
cov_s = np.where(mask_s0, 1.0, np.clip(DIL + 0.5 - d_out, 0, 1)).astype(np.float32)
mask_s = cov_s > 0.5

dia_v = np.array([[921.97, 184.06], [947.56, 209.66], [921.97, 235.25], [896.38, 209.66]]) * SC + [OX, OY]
dc = dia_v.mean(axis=0)
dia_v = dc + (dia_v - dc) * 1.38 + [9 * SC, -2 * SC]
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

# ---------- satin height for the script ----------
PITCH = 13.0                      # px between threads along the stroke
SLANT = math.tan(math.radians(26))
sk_ty = np.zeros((H, W), np.float32); sk_tx = np.zeros((H, W), np.float32)
sk_ar = np.zeros((H, W), np.float32); sk_bi = np.zeros((H, W), np.int32); sk_tm = np.zeros((H, W), np.float32)
for p, t in sk_t.items():
    sk_ty[p] = t[0]; sk_tx[p] = t[1]; sk_ar[p] = sk_arc[p]; sk_bi[p] = sk_bid[p]; sk_tm[p] = first_t.get(p, 0.0)
ty, tx, arc, bid, tim = sk_ty[iy, ix], sk_tx[iy, ix], sk_ar[iy, ix], sk_bi[iy, ix], sk_tm[iy, ix]
# local frame: along = t, across = n (perp)
dy = yy - iy.astype(np.float32); dx = xx - ix.astype(np.float32)
across = dx * (-ty) + dy * tx            # signed distance from the skeleton (2D cross)
halfw = np.maximum(dt_in[iy, ix], 1.0).astype(np.float32)
phase = (arc + across * SLANT) / PITCH
thread_id = np.floor(phase)
f = phase - thread_id
h_rand = (np.sin(thread_id * 12.9898 + bid * 78.233) * 43758.5453) % 1.0
dn = np.clip(np.abs(across) / (halfw * (1.0 + 0.06 * (h_rand - 0.5))), 0, 1.2)
dome = np.sqrt(np.clip(1 - dn ** 2.2, 0, 1))
thr = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1))                     # round thread cross-section
fil = 0.5 + 0.5 * np.sin(f * 2 * math.pi * 3.0 + h_rand * 6.28)       # filaments inside each thread
h_s = dome * (0.76 + 0.24 * thr) * (0.97 + 0.06 * h_rand)
h_s *= np.clip(cov_s * 1.4, 0, 1)

# ---------- the diamond: satin border + tatami fill ----------
ux, uy = xx + 0.5 - dc[0], yy + 0.5 - dc[1]
d_edge = (r_dia - l1) / math.sqrt(2)                      # perpendicular distance to the nearest edge
BW = r_dia / math.sqrt(2) * 0.26                         # border column width
# nearest edge: quadrant decides the edge direction; stitches run perpendicular to it
sx, sy = np.sign(ux), np.sign(uy)
edge_dir_x, edge_dir_y = -sy / math.sqrt(2), sx / math.sqrt(2)   # along the edge
along_edge = ux * edge_dir_x + uy * edge_dir_y
ph_b = along_edge / (PITCH * 0.42)
fb = ph_b - np.floor(ph_b)
id_b = np.floor(ph_b) + (sx * 3 + sy * 7)
rb = (np.sin(id_b * 12.9898) * 43758.5453) % 1.0
dnb = np.clip(np.abs(d_edge - BW / 2) / (BW / 2 * (1 + 0.08 * (rb - 0.5))), 0, 1.2)
border = (d_edge < BW * (1 + 0.04 * rb)).astype(np.float32)
h_border = np.sqrt(np.clip(1 - dnb ** 2.2, 0, 1)) * (0.72 + 0.24 * np.sqrt(np.clip(1 - (2 * fb - 1) ** 2, 0, 1)) + 0.04 * rb)
# fill: rows of thread at -24 degrees, long stitches with staggered needle points
ang = math.radians(-24)
fx, fy = math.cos(ang), math.sin(ang)
along_f = ux * fx + uy * fy; across_f = -ux * fy + uy * fx
row = across_f / (PITCH * 0.46); rid = np.floor(row); fr = row - rid
seg = (along_f / (PITCH * 3.2) + (rid % 3) / 3.0)
fs = seg - np.floor(seg)
needle = np.exp(-((fs - 0.5) ** 2) / 0.0012)             # small dips where the needle went in
h_fill = 0.62 * (0.8 + 0.2 * np.sqrt(np.clip(1 - (2 * fr - 1) ** 2, 0, 1))) - 0.08 * needle
h_d = np.where(border > 0.5, h_border, np.maximum(h_fill, 0)) * np.clip(cov_d * 1.4, 0, 1)

# ---------- combine, normals ----------
height = np.maximum(h_s, h_d)
height = ndi.gaussian_filter(height, 0.6)
HPX = 0.011 * LW                                       # embroidery height ≈ 1.1% of the logo width
gy, gx = np.gradient(height * HPX)
n = np.dstack([-gx, gy, np.ones_like(gx)])              # image x right, y up
n /= np.linalg.norm(n, axis=2, keepdims=True)
nimg = ((n * 0.5 + 0.5) * 255).round().astype(np.uint8)
Image.fromarray(nimg, 'RGB').save(OUT + 'emb-n.webp', quality=92, method=6)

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
