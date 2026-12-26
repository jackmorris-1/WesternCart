# Sculpts the cattle, buffalo and snake head from blended solids, colours them and works out bone weights.
# python -I animals.py <outdir>   ->  <name>.npz, read by build.py (Blender) for decimation and packing.
import sys, numpy as np
from skimage import measure
from scipy.ndimage import gaussian_filter
OUT = sys.argv[1]; rng = np.random.default_rng(5)

def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
class Field:
    def __init__(s, lo, hi, h):
        s.lo, s.h = np.array(lo, float), h; n = np.ceil((np.array(hi) - lo) / h).astype(int)
        ax = [np.arange(n[i], dtype=np.float32) * h + lo[i] for i in range(3)]; s.X, s.Y, s.Z = np.meshgrid(*ax, indexing='ij'); s.d = np.full(s.X.shape, 9., np.float32)
    def cone(s, a, b, r0, r1, k=.06, sq=(1, 1, 1), mirror=True, cut=False):
        X = np.abs(s.X) if mirror and (abs(a[0]) + abs(b[0]) > 0) else s.X; a, b = np.array(a, float), np.array(b, float); ab = b - a; q = np.array(sq, float)
        px, py, pz = (X - a[0]), (s.Y - a[1]), (s.Z - a[2]); t = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / max(ab @ ab, 1e-9), 0, 1)
        d = np.sqrt(((px - ab[0] * t) / q[0]) ** 2 + ((py - ab[1] * t) / q[1]) ** 2 + ((pz - ab[2] * t) / q[2]) ** 2) - (r0 + (r1 - r0) * t); d *= q.min() if q.min() < 1 else 1
        s.d = (-smin(-s.d, d, k) if cut else smin(s.d, d, k)).astype(np.float32)
    def noise(s, amp, size, where=None):
        n = gaussian_filter(rng.standard_normal(s.d.shape).astype(np.float32), size); n /= n.std(); s.d += n * amp * (1 if where is None else where)
    def mesh(s):
        v, f, n, _ = measure.marching_cubes(s.d, 0, spacing=(s.h,) * 3); return v + s.lo, f[:, ::-1].copy()
def tube(path, rad, seg=10):
    path = np.array(path, float); n = len(path); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; V, F = [], []; up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([0, 1., 0])
    for i in range(n):
        a = np.cross(T[i], up); a /= np.linalg.norm(a); b = np.cross(a, T[i])
        for k in range(seg): q = k / seg * 2 * np.pi; V.append(path[i] + (a * np.cos(q) + b * np.sin(q)) * rad[i])
    for i in range(n - 1):
        for k in range(seg): p, q = i * seg + k, i * seg + (k + 1) % seg; F += [[p, q, p + seg], [q, q + seg, p + seg]]
    V.append(path[-1]); F += [[(n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg, len(V) - 1] for k in range(seg)]; return np.array(V), np.array(F)
def spline(P, n):
    P = np.array(P, float); t = np.linspace(0, len(P) - 1, n); from scipy.interpolate import CubicSpline; return CubicSpline(range(len(P)), P)(t)
def seg_d(p, a, b): a, b = np.array(a, float), np.array(b, float); ab = b - a; t = np.clip((p - a) @ ab / (ab @ ab), 0, 1); return np.linalg.norm(p - (a + ab * t[:, None]), axis=1)
def vnoise(p, scale, seed):
    from scipy.ndimage import map_coordinates; g = np.random.default_rng(seed).random((32, 32, 32)); return map_coordinates(g, (p * scale + 100).T % 32, order=1, mode='grid-wrap')
def fbm(p, s, seed): return vnoise(p, s, seed) * .55 + vnoise(p, s * 2.1, seed + 1) * .3 + vnoise(p, s * 4.3, seed + 2) * .15
FUR, HORN = 7, 8

def weights(p, bones, soft=.09):
    W = np.stack([np.exp(-(np.maximum(0, seg_d(p, a, b) - r) / soft) ** 1) for a, b, r in bones], 1); W = W ** 3; i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1)
    if w.shape[1] < 4: pad = 4 - w.shape[1]; w = np.pad(w, ((0, 0), (0, pad))); i = np.pad(i, ((0, 0), (0, pad)))
    w /= np.maximum(w.sum(1), 1e-12)[:, None]; return i.astype(np.uint8), w
def finish(name, parts, bones, heads, parent):
    V, F, C, L, base = [], [], [], [], 0
    for v, f, c, l in parts:
        f = np.asarray(f); o = v - v.mean(0); f = f[:, ::-1] if np.einsum('ij,ij->i', o[f[:, 0]], np.cross(o[f[:, 1]], o[f[:, 2]])).sum() < 0 else f # faces point outwards
        V.append(v); F.append(f + base); C.append(np.broadcast_to(c, v.shape)); L.append(np.full(len(v), l, np.uint8)); base += len(v)
    V = np.concatenate(V); si, sw = weights(V, bones); np.savez(f'{OUT}/{name}.npz', nbody=len(parts[0][0]), v=V, f=np.concatenate(F), c=np.clip(np.concatenate(C), 0, 1), l=np.concatenate(L), si=si, sw=sw, heads=np.array(heads, float), parent=np.array(parent)); print(name, V.shape)

def beast(name, bison):
    S = Field((-.62, -.02, -1.45), (.62, 2.15, 2.05), .017); c = S.cone
    if bison:
        for a, b, r0, r1, k, q in [((0, 1.12, -.82), (0, 1.08, -.1), .35, .42, .1, (.82, 1, 1)), ((0, 1.08, -.1), (0, 1.12, .55), .44, .53, .16, (.8, 1, 1)), ((0, 1.62, .32), (0, 1.5, .62), .31, .33, .24, (.62, 1, 1)), ((0, 1.45, -.75), (0, 1.62, .1), .14, .22, .2, (.7, 1, 1)),
            ((0, 1.2, .8), (0, 1.12, 1.15), .42, .31, .16, (.78, 1, 1)), ((0, 1.2, 1.25), (0, .98, 1.5), .25, .19, .12, (.95, 1, 1)), ((0, .95, 1.5), (0, .74, 1.72), .17, .115, .08, (1.05, 1, 1)), ((0, .66, 1.36), (0, .5, 1.4), .13, .04, .1, (.7, 1, 1)), ((0, .75, .75), (0, .85, 1.2), .24, .16, .15, (.6, 1, 1))]: c(a, b, r0, r1, k, q)
        fx, rx, fz, rz, up = .24, .22, .52, -.82, .95; lr = 1.12
    else:
        for a, b, r0, r1, k, q in [((0, 1.16, -.82), (0, 1.08, -.1), .32, .38, .1, (.86, 1, 1)), ((0, 1.08, -.1), (0, 1.1, .5), .4, .37, .14, (.84, 1, 1)), ((0, 1.4, .42), (0, 1.38, .3), .16, .15, .18, (.7, 1, 1)), ((0, 1.41, -.85), (0, 1.42, .4), .075, .08, .1, (.8, 1, 1)),
            ((0, 1.2, .72), (0, 1.36, 1.12), .27, .17, .13, (.7, 1, 1)), ((0, .84, .72), (0, 1.18, 1.14), .1, .06, .1, (.45, 1, 1)), ((0, 1.44, 1.2), (0, 1.33, 1.42), .145, .115, .07, (.95, 1, 1)), ((0, 1.33, 1.42), (0, 1.14, 1.68), .11, .088, .06, (1, 1, 1)), ((0, 1.28, 1.24), (0, 1.12, 1.52), .085, .06, .07, (.9, 1, 1)), ((0, 1.12, 1.68), (0, 1.13, 1.7), .092, .09, .04, (1.12, .85, 1))]: c(a, b, r0, r1, k, q)
        c((.17, 1.4, -.72), (.17, 1.38, -.68), .09, .08, .1); fx, rx, fz, rz, up = .21, .2, .52, -.78, 1.0; lr = 1
    # legs: shoulder, forearm, knee, cannon, fetlock; thigh, gaskin, hock, cannon
    c((fx, up + .08, fz), (fx - .01, .66, fz + .03), .17 * lr, .085 * lr, .1); c((fx - .01, .66, fz + .03), (fx - .015, .5, fz + .03), .083 * lr, .07 * lr, .04); c((fx - .015, .5, fz + .03), (fx - .02, .18, fz + .01), .055 * lr, .046 * lr, .04); c((fx - .02, .17, fz + .015), (fx - .02, .15, fz + .025), .058 * lr, .056 * lr, .03)
    c((rx, up + .06, rz + .06), (rx + .015, .74, rz + .1), .25 * lr, .15 * lr, .12, (.8, 1, 1)); c((rx + .015, .76, rz + .1), (rx, .54, rz - .1), .125 * lr, .072 * lr, .06); c((rx, .54, rz - .1), (rx - .01, .5, rz - .11), .075 * lr, .068 * lr, .03); c((rx - .01, .5, rz - .11), (rx - .02, .18, rz - .03), .058 * lr, .048 * lr, .04); c((rx - .02, .17, rz - .025), (rx - .02, .15, rz - .01), .06 * lr, .058 * lr, .03)
    if bison: ey, ez, ex, my, mz = 1.06, 1.45, .2, .72, 1.8
    else: ey, ez, ex, my, mz = 1.385, 1.36, .115, 1.12, 1.76
    c((ex, ey + .035, ez), (ex - .005, ey + .03, ez - .05), .035, .035, .04); c((ex + .045, ey, ez + .005), (ex + .045, ey, ez + .005), .026, .026, .015, cut=True); c((.045, my + .02, mz), (.055, my + .01, mz - .01), .017, .014, .02, cut=True)
    if bison: S.noise(.016, 1.6, np.clip((S.Z - .1) * 1.6, 0, 1) * np.clip((S.Y - .55) * 3, 0, 1)); S.noise(.005, 3)
    else: S.noise(.0035, 4)
    v, f = S.mesh(); y, z = v[:, 1], v[:, 2]; n = fbm(v, 2.1, 3); fine = fbm(v, 11, 9)[:, None]
    if bison:
        front = np.clip((z - .0) * 1.6 + (n - .5) * 1.2, 0, 1)[:, None]; col = np.array([.36, .2, .1]) * (1 - front) + np.array([.115, .06, .035]) * front; col = np.where(((y > 1.55) & (z < .5))[:, None], col * 1.25 + [.05, .025, .01], col)
    else:
        w = np.clip((n - .5) * 14, 0, 1)[:, None]; w = np.maximum(w, np.clip((.72 - y) * 5, 0, 1)[:, None] * .75); face = np.exp(-((v[:, 0] / .05) ** 2))[:, None] * (z > 1.25)[:, None] * (y > 1.15)[:, None]; w = np.maximum(w, face); col = np.array([.4, .165, .06]) * (1 - w) + np.array([.78, .69, .56]) * w
        nose = np.exp(-(((v - [0, 1.12, 1.76]) ** 2).sum(1) / .012))[:, None]; col = col * (1 - nose) + np.array([.3, .17, .13]) * nose
    legs = np.clip((.5 - y) * 3, 0, 1)[:, None]; col = col * (1 - legs * .35) * (.72 + fine * .56); col *= np.clip(.55 + y * .5, 0, 1)[:, None]
    parts = [(v, f, col, FUR)]
    for s in (-1, 1):
        for (x, zz) in ((fx - .02, fz + .02), (rx - .02, rz - .02)): # hooves, split toe
            for t in (-1, 1): h, hf = tube([[s * x + t * .032, .15, zz - .005], [s * x + t * .036, .1, zz + .012], [s * x + t * .04, .02, zz + .035], [s * x + t * .04, .0, zz + .03]], [.045 * lr, .052 * lr, .062 * lr, .055 * lr], 7); parts.append((h, hf, [.06, .045, .04], HORN))
        e, ef = tube(spline([[s * (ex - .01), ey, ez - .02], [s * (ex + .018), ey, ez], [s * (ex + .028), ey, ez + .004]], 5), [.02, .031, .026, .015, .004], 8); parts.append((e, ef, [.012, .009, .008], HORN))
        if bison:
            hp = spline([[s * .17, 1.3, 1.28], [s * .34, 1.32, 1.27], [s * .43, 1.45, 1.26], [s * .39, 1.6, 1.24]], 11); hr = np.linspace(.07, .008, 11); ear = [[s * .2, 1.22, 1.2], [s * .33, 1.17, 1.14], [s * .42, 1.1, 1.1]]
        else:
            hp = spline([[s * .07, 1.56, 1.17], [s * .36, 1.6, 1.18], [s * .68, 1.62, 1.26], [s * .95, 1.76, 1.32], [s * 1.08, 2.02, 1.28]], 17); hr = np.interp(np.linspace(0, 1, 17), [0, .5, 1], [.062, .045, .007]); ear = [[s * .12, 1.47, 1.15], [s * .25, 1.43, 1.12], [s * .37, 1.36, 1.1]]
        h, hf = tube(hp, hr, 9); t = np.repeat(np.linspace(0, 1, len(hp)), 9); t = np.append(t, 1)[:, None]; hc = (np.array([.55, .45, .3]) * (1 - t) + np.array([.09, .06, .045]) * t ** 2) if not bison else np.array([.1, .075, .06]) * (1 + t * 0); parts.append((h, hf, hc * (.8 + .4 * fbm(h, 20, 4)[:, None]), HORN))
        E = spline(ear, 7); ev, ef = tube(E, [.028, .05, .062, .06, .05, .034, .01], 8); m = np.repeat(np.arange(7), 8); cen = np.vstack([E[m], E[-1]]); dd = ev - cen; ev = cen + dd * [.55, 1, .55]; parts.append((ev, ef, [.13, .07, .04] if bison else [.33, .14, .06], FUR))
    ty = 1.5 if bison else 1.42; tz = -1.12 if bison else -1.1; tp = spline([[0, ty - .1, tz + .02], [0, ty - .16, tz - .1], [0, ty - .5, tz - .13], [0, ty - .82, tz - .1], [0, ty - 1.02, tz - .09]], 12); tl, tf = tube(tp, [.05, .035, .028, .024, .022, .02, .02, .028, .05, .055, .04, .01], 7); parts.append((tl, tf, [.1, .055, .03] if bison else [.3, .14, .07], FUR))
    hn = (0, 1.25, .8) if bison else (0, 1.24, .72); hd = (0, 1.25, 1.22) if bison else (0, 1.44, 1.16); tip = (0, .74, 1.75) if bison else (0, 1.14, 1.68)
    B = [((0, 1.12, -.75), (0, 1.12, .55), .4), (hn, hd, .16), (hd, tip, .12)]; H = [(0, 1.1, 0), hn, hd]; PA = [-1, 0, 1]
    for s in (1, -1): B += [((s * fx, 1.0, fz), (s * fx, .6, fz + .03), .1), ((s * fx, .56, fz + .03), (s * fx, .02, fz + .02), .05)]; H += [(s * fx, 1.05, fz), (s * fx, .58, fz + .03)]; PA += [0, len(H) - 2]
    for s in (1, -1): B += [((s * rx, 1.0, rz + .05), (s * rx, .58, rz - .06), .13), ((s * rx, .52, rz - .1), (s * rx, .02, rz - .02), .05)]; H += [(s * rx, 1.08, rz + .08), (s * rx, .54, rz - .09)]; PA += [0, len(H) - 2]
    B.append((tuple(tp[1]), tuple(tp[-1]), .02)); H.append(tuple(tp[0])); PA.append(0); finish(name, parts, B, H, PA)
beast('longhorn', False); beast('buffalo', True)

# Rattlesnake head: the body is a separate tube
S = Field((-.2, -.13, -.22), (.2, .16, .3), .006)
for a, b, r0, r1, k, q in [((0, 0, -.2), (0, .01, -.02), .05, .055, .03, (1, .9, 1)), ((.045, .012, -.01), (.03, .012, .04), .056, .05, .05, (1, .72, 1)), ((0, .012, .0), (0, 0, .2), .07, .048, .05, (1, .62, 1)), ((.034, .035, .06), (.026, .03, .13), .02, .014, .02, (1, 1, 1)), ((0, -.02, .02), (0, -.02, .17), .06, .042, .02, (1, .45, 1))]: S.cone(a, b, r0, r1, k, q)
S.cone((.047, .024, .1), (.05, .024, .102), .015, .015, .008, cut=True); S.cone((.05, -.012, .02), (.03, -.012, .24), .004, .004, .012, cut=True)
v, f = S.mesh(); n = fbm(v, 14, 2)[:, None]; col = np.array([.42, .28, .14]) * (.7 + n * .7); stripe = np.exp(-((v[:, 1] - .024 + (v[:, 2] - .1) * .25) / .012) ** 2)[:, None] * (np.abs(v[:, 0]) > .03)[:, None]; col = col * (1 - stripe * .7); col = np.where(v[:, 1:2] < -.012, np.array([.66, .55, .38]) * (.8 + n * .4), col)
parts = [(v, f, col, 5)]
for s in (-1, 1):
    e, ef = tube([[s * .034, .024, .1], [s * .05, .024, .102], [s * .055, .024, .103]], [.014, .013, .005], 8); parts.append((e, ef, [.75, .38, .03], HORN)); e, ef = tube([[s * .05, .024, .1], [s * .0565, .024, .1035]], [.004, .0035], 6); parts.append((e, ef, [.01, .01, .01], HORN))
finish('snakehead', parts, [((0, 0, -.2), (0, 0, .2), .1)], [(0, 0, 0)], [-1])

# Engine driver, standing at the throttle: coat, skin and hat are separate so they can be tinted per rider
def solo(name, S, layer): v, f = S.mesh(); n = fbm(v, 9, 6)[:, None]; finish(name, [(v, f, np.ones(3) * (.75 + n * .5), layer)], [((0, 0, -.2), (0, 0, .2), .1)], [(0, 0, 0)], [-1])
S = Field((-.5, .7, -.45), (.5, 1.75, .6), .013)
for a, b, r0, r1, k, q in [((0, 1.0, 0), (0, 1.4, .03), .2, .19, .06, (1, 1, .72)), ((.12, 1.5, .03), (.2, 1.47, .02), .08, .085, .06, (1, 1, 1)), ((.21, 1.47, .02), (.3, 1.22, .06), .078, .064, .04, (1, 1, 1)), ((.3, 1.22, .06), (.24, 1.24, .34), .062, .05, .03, (1, 1, 1)), ((0, 1.56, .03), (.06, 1.54, .06), .09, .075, .05, (1, .7, 1)), ((.1, .98, 0), (.12, .92, .0), .16, .18, .08, (1, 1, .8))]: S.cone(a, b, r0, r1, k, q)
S.noise(.005, 3); solo('driver_coat', S, 5)
S = Field((-.4, 1.1, -.3), (.4, 2.0, .6), .011)
for a, b, r0, r1, k, q in [((0, 1.72, .07), (0, 1.8, .05), .098, .105, .04, (.85, 1, 1)), ((0, 1.65, .12), (0, 1.63, .13), .062, .05, .05, (1, 1, 1)), ((0, 1.72, .18), (0, 1.685, .2), .017, .022, .02, (1, 1, 1)), ((0, 1.55, .04), (0, 1.65, .05), .06, .06, .04, (1, 1, 1)), ((.24, 1.24, .36), (.22, 1.25, .41), .042, .036, .02, (1, 1, 1)), ((.09, 1.72, .06), (.098, 1.73, .05), .025, .02, .01, (.6, 1, 1))]: S.cone(a, b, r0, r1, k, q)
S.cone((.04, 1.74, .185), (.045, 1.74, .18), .02, .02, .02, cut=True); solo('driver_skin', S, 8)
S = Field((-.4, 1.7, -.42), (.4, 2.15, .55), .011); X, Y, Z = np.abs(S.X), S.Y - 1.84, S.Z - .05; r = np.sqrt((S.X / .82) ** 2 + Z ** 2); S.d = np.maximum(r - .33, np.abs(Y - X ** 2 * 1.1 + np.maximum(0, Z) ** 2 * .35) - .012).astype(np.float32); S.cone((0, 1.86, .04), (0, 1.99, .03), .125, .1, .03, (.88, 1, 1.05)); S.cone((0, 2.12, .1), (0, 2.12, -.06), .03, .03, .06, cut=True); solo('driver_hat', S, 5)
