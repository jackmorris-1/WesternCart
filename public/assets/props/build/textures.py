# python -I textures.py <dir of Poly Haven jpgs> <outdir>: packs the shared prop materials and renders the lit dust sprites.
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
SRC, OUT = sys.argv[1:3]; N = 512; rng = np.random.default_rng(11)
def load(n, mp, flip=False): a = Image.open(f'{SRC}/{n}_{mp}.jpg').convert('RGB').resize((N, N), Image.LANCZOS); a = a.rotate(90) if flip else a; return np.asarray(a).astype(np.float32) / 255
def tile(sig, seed=0):
    n = gaussian_filter(np.random.default_rng(seed).standard_normal((N, N)), sig, mode='wrap'); n -= n.min(); return n / n.max()
def nrm(h, k): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l * .5 + .5, dy / l * .5 + .5], -1)
def level(c, mean): return np.clip(c * mean / c.mean(), 0, 1)
def grey(c, keep=.25): g = c.mean(-1, keepdims=True); return g + (c - g) * keep
L = []
def tex(n, mean=None, g=None, turn=False):
    c = load(n, 'Diffuse', turn); q = load(n, 'nor_gl', turn); q = np.stack([1 - q[..., 1], q[..., 0]], -1) if turn else q[..., :2]
    if g is not None: c = grey(c, g)
    if mean: c = level(c, mean)
    L.append((c, q, load(n, 'Rough', turn)[..., 0]))
tex('rough_wood', .42); tex('wood_table_worn', .3, turn=True); tex('rust_coarse_01', .27); tex('rusty_metal_04', .5, .8)
# 4 worn steel: scratches and grime
sc = np.zeros((N, N)); yy, xx = np.mgrid[0:N, 0:N]
for i in range(420): x, y, a, l = rng.random() * N, rng.random() * N, rng.normal(0, .35) + (np.pi / 2 if rng.random() < .25 else 0), rng.integers(15, 130); t = np.arange(l); sc[(y + np.sin(a) * t).astype(int) % N, (x + np.cos(a) * t).astype(int) % N] = rng.random() * .8 + .2
sc = gaussian_filter(sc, .55, mode='wrap'); gr = tile(22, 1) * .5 + tile(7, 2) * .3 + tile(2, 3) * .2; g = np.clip((gr - .42) * 4, 0, 1); al = .78 - g * .38 + sc * .3; L.append((np.stack([al, al * (1 - g * .06), al * (1 - g * .14)], -1), nrm(gr * .5 - sc * .35, 2.2), np.clip(.3 + g * .42 - sc * .15, 0, 1)))
tex('brown_leather', .55, .2)
# 6 rope: twisted strands running along v
u, v = xx / N, yy / N; ph = (u * 3 + v * 4) % 1; st = np.sin(ph * np.pi) ** .6; fib = np.sin((u * 60 - v * 26) * 2 * np.pi + tile(5, 4) * 5) * .5 + .5; h = st * .8 + fib * .13; L.append((np.stack([(.34 + .5 * st) * (.8 + .3 * fib)] * 3, -1) * [1, .93, .8], nrm(h, 9), .92 + 0 * h))
# 7 short coat: fine hair strokes along v
h = np.zeros((N, N)); 
for k in range(3): n = np.random.default_rng(20 + k).standard_normal((N, N)); h += gaussian_filter(np.roll(n, k * 9, 0), (9 + 5 * k, .8 + .25 * k), mode='wrap') * (1 + k)
h = (h - h.min()) / (h.max() - h.min()); cl = tile(12, 8); al = np.clip(.72 + (h - .5) * 1.1 + (cl - .5) * .35, .2, 1); L.append((np.stack([al] * 3, -1), nrm(h, 5), .78 + (cl - .5) * .2))
# 8 plain worn surface: horn, bone, stone, produce
h = tile(3, 9) * .4 + tile(14, 10) * .4 + tile(1, 12) * .2; al = np.clip(.78 + (h - .5) * .6, 0, 1); L.append((np.stack([al] * 3, -1), nrm(h, 3), np.clip(.52 + (h - .5) * .5, 0, 1)))
Image.fromarray((np.concatenate([np.clip(c, 0, 1) for c, _, _ in L]) * 255).astype(np.uint8)).save(f'{OUT}/kit_color.jpg', quality=88, subsampling=0)
Image.fromarray((np.concatenate([np.dstack([n, r]) for _, n, r in L]).clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/kit_detail.jpg', quality=90, subsampling=0); print('layers', len(L))

# Dust: 16 small clouds, lit from six sides by marching light through a density volume. The shader mixes the six by sun direction.
M, R = 112, 256; ax = np.linspace(-1, 1, M); X, Y, Z = np.meshgrid(ax, ax, ax, indexing='ij'); A = np.zeros((R * 4, R * 4, 4)); B = np.zeros((R * 4, R * 4, 3))
def vol(n, seed): g = np.random.default_rng(seed).standard_normal((n + 3,) * 3); f = zoom(g, (M + 8) / (n + 3), order=3)[:M, :M, :M]; return f / f.std()
for i in range(16):
    r = np.sqrt(X * X * rng.uniform(.8, 1.25) + Y * Y * rng.uniform(.9, 1.4) + Z * Z); n1, n2, n3, n4 = vol(4, i * 9 + 1), vol(9, i * 9 + 2), vol(19, i * 9 + 3), vol(40, i * 9 + 4)
    bil = -np.abs(n2) * .3 - np.abs(n3) * .16 + n1 * .2 + n4 * .035; d = np.clip((.86 + bil - r) * 2.6, 0, 1) ** 1.25 * np.clip((1 - r) * 5, 0, 1); d = d * .115 * (112 / M)
    def T(axis, back): q = np.cumsum(d[tuple(slice(None, None, -1) if (a == axis and back) else slice(None) for a in range(3))], axis); q = q[tuple(slice(None, None, -1) if (a == axis and back) else slice(None) for a in range(3))]; return np.exp(-q * .62)
    view = np.exp(-(np.cumsum(d[:, :, ::-1], 2)[:, :, ::-1])); w = view * d; al = 1 - np.exp(-d.sum(2)); S = np.maximum(w.sum(2), 1e-4); im = lambda axis, back: (w * T(axis, back)).sum(2) / S
    # light arriving from +x travels towards -x, so it is absorbed by everything on the +x side
    ch = [im(0, True), im(1, True), im(2, True), im(0, False), im(1, False), im(2, False)]; mask = np.clip(al * 40, 0, 1)
    out = [zoom(np.where(mask > 0, c, .5), R / M, order=1).T[::-1] for c in ch] + [zoom(al, R / M, order=1).T[::-1]]; y, x = (i // 4) * R, (i % 4) * R
    for k in range(3): A[y:y + R, x:x + R, k] = out[k]; B[y:y + R, x:x + R, k] = out[k + 3]
    A[y:y + R, x:x + R, 3] = np.clip(out[6] * 1.02, 0, 1)
Image.fromarray((A.clip(0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/dust_a.png', optimize=True); Image.fromarray((B.clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/dust_b.jpg', quality=88, subsampling=0); print(A[..., 3].mean(), A[..., :3].mean((0, 1)), B.mean((0, 1)))
