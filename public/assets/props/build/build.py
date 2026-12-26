# Blender -b --factory-startup --python build.py -- <work dir with npz> <Poly Haven dir> <outdir>
# Builds every hard-surface prop, bakes contact shade into vertex colours, and packs all prop meshes into pack.bin + pack.json.
import bpy, bmesh, sys, json, math, random, os
import numpy as np
from mathutils import Matrix, Vector, Euler
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
WORK, PH, OUT = sys.argv[sys.argv.index('--') + 1:][:3]; PI = math.pi; random.seed(4)
WOOD, STAIN, RUST, PAINT, STEEL, LEATHER, ROPE, FUR, PLAIN, GLOW, GLOSS = range(11)
TILE = {WOOD: 1.1, STAIN: 1.2, RUST: 1.3, PAINT: 1.7, STEEL: .9, LEATHER: .5, ROPE: 1, FUR: .55, PLAIN: .7, GLOW: 1, GLOSS: 1}
BRASS, GOLD, IRON = (.62, .38, .13), (1, .62, .16), (.2, .19, .19)

class Model:
    def __init__(s): s.V, s.F, s.UV, s.L, s.C = [], [], [], [], [] # verts, faces (index lists), per-corner uv lists, per-face layer and tint
    def add(s, V, F, at=(0, 0, 0), rot=(0, 0, 0), layer=WOOD, tint=(1, 1, 1), grain=1, uv=None, vary=.12, tints=None):
        b = len(s.V); M = Euler(rot, 'XYZ').to_matrix(); off = (random.random(), random.random()); k = 1 + random.uniform(-vary, vary); T = TILE[layer]
        for f_i, f in enumerate(F):
            p = [Vector(V[i]) for i in f]
            if uv: s.UV.append(uv[f_i])
            else:
                n = (p[1] - p[0]).cross(p[2] - p[0]); a = max(range(3), key=lambda q: abs(n[q])); o = [q for q in range(3) if q != a]; v = grain if grain in o else o[1]; u = [q for q in o if q != v][0]; s.UV.append([(q[u] / T + off[0], q[v] / T + off[1]) for q in p])
            s.F.append([i + b for i in f]); s.L.append(layer); s.C.append([tuple(c * k for c in (tints[i] if tints else tint)) for i in f])
        s.V += [tuple(M @ Vector(v) + Vector(at)) for v in V]; return s
    def merge(s, o, at=(0, 0, 0), rot=(0, 0, 0), k=1):
        b = len(s.V); M = Euler(rot, 'XYZ').to_matrix(); s.V += [tuple(M @ (Vector(v) * k) + Vector(at)) for v in o.V]; s.F += [[i + b for i in f] for f in o.F]; s.UV += o.UV; s.L += o.L; s.C += o.C; return s
    def bm(s, bm, at, rot, **k): bm.verts.index_update(); s.add([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], at, rot, **k); bm.free(); return s
    def box(s, size, at=(0, 0, 0), rot=(0, 0, 0), bevel=.015, taper=None, **k):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper:
            for v in bm.verts:
                if v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * .3), segments=1, affect='EDGES')
        k.setdefault('grain', max(range(3), key=lambda q: size[q])); return s.bm(bm, at, rot, **k)
    def lathe(s, prof, n=16, at=(0, 0, 0), rot=(0, 0, 0), layer=WOOD, wob=0, **k): # prof = [(radius, y)], turned about y
        V, F, UV = [], [], []; T = TILE[layer]; L = [0]; R = max(p[0] for p in prof)
        for a, b in zip(prof, prof[1:]): L.append(L[-1] + math.dist(a, b))
        for r, y in prof:
            for i in range(n): a = i / n * 2 * PI; q = r * (1 + random.uniform(-wob, wob)); V.append((math.cos(a) * q, y, -math.sin(a) * q))
        rep = max(1, round(2 * PI * R / T))
        for j in range(len(prof) - 1):
            for i in range(n): p, q = j * n + i, j * n + (i + 1) % n; F.append([p, q, q + n, p + n]); UV.append([(i / n * rep, L[j] / T), ((i + 1) / n * rep, L[j] / T), ((i + 1) / n * rep, L[j + 1] / T), (i / n * rep, L[j + 1] / T)])
        if math.dist(prof[0], prof[-1]) > 1e-6:
            for end, j in ((0, 0), (1, len(prof) - 1)):
                if prof[j][0] > .002: V.append((0, prof[j][1], 0)); c = len(V) - 1; F += [([c, j * n + (i + 1) % n, j * n + i] if not end else [c, j * n + i, j * n + (i + 1) % n]) for i in range(n)]; UV += [[(V[x][0] / T, V[x][2] / T) for x in f] for f in F[-n:]]
        return s.add(V, F, at, rot, layer=layer, uv=UV, **k)
    def cyl(s, r, h, at=(0, 0, 0), rot=(0, 0, 0), n=12, r2=None, bevel=.02, **k):
        r2 = r if r2 is None else r2; b = min(bevel, h * .3, r * .3); return s.lathe([(r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2)] if b else [(r, -h / 2), (r2, h / 2)], n, at, rot, **k)
    def tube(s, path, r, n=8, closed=False, layer=ROPE, tints=None, **k):
        P = [Vector(p) for p in path]; m = len(P); V, F, UV = [], [], []; R = r if callable(r) else (lambda t: r); up = Vector((0, 1, 0)); L = 0; vs = [0]; pa = None; TT = []
        for i, p in enumerate(P):
            t = ((P[(i + 1) % m] - P[i - 1]) if closed else (P[min(m - 1, i + 1)] - P[max(0, i - 1)])).normalized(); a = (pa - t * pa.dot(t)) if pa else t.cross(up if abs(t.y) < .9 else Vector((1, 0, 0))); a.normalize(); pa = a; b = t.cross(a); q = R(i / (m - 1))
            for j in range(n): w = j / n * 2 * PI; V.append(tuple(p + (a * math.cos(w) + b * math.sin(w)) * q)); TT.append(tints(i / (m - 1), j / n) if tints else None)
            if i: L += (P[i] - P[i - 1]).length; vs.append(L)
        cir = 2 * PI * max(R(.5), 1e-3); asp = 1 / cir if layer == ROPE else 1 / TILE[layer]; reps = 1 if layer == ROPE else max(1, round(cir / TILE[layer]))
        for i in range(m if closed else m - 1):
            v0, v1 = vs[i] * asp, (vs[i + 1] if i + 1 < m else L + (P[0] - P[-1]).length) * asp; o = ((i + 1) % m) * n
            for j in range(n): p, q = i * n + j, i * n + (j + 1) % n; F.append([p, q, o + (j + 1) % n, o + j]); UV.append([(j / n * reps, v0), ((j + 1) / n * reps, v0), ((j + 1) / n * reps, v1), (j / n * reps, v1)])
        if not closed:
            for e in (0, m - 1): V.append(tuple(P[e])); TT.append(tints(e / (m - 1), 0) if tints else None); c = len(V) - 1; F += [([c, e * n + (j + 1) % n, e * n + j] if not e else [c, e * n + j, e * n + (j + 1) % n]) for j in range(n)]; UV += [[(.5, 0), (.4, .1), (.6, .1)]] * n
        return s.add(V, F, layer=layer, uv=UV, tints=TT if tints else None, **k)
    def torus(s, R, r, at=(0, 0, 0), rot=(0, 0, 0), n=24, m=7, **k): return s.merge(Model().tube([(math.cos(i / n * 2 * PI) * R, 0, math.sin(i / n * 2 * PI) * R) for i in range(n)], r, m, closed=True, **k), at, rot)
    def extrude(s, pts, depth, at=(0, 0, 0), rot=(0, 0, 0), bevel=.01, **k): # outline in xy, thickness along z
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, -depth / 2)) for x, y in pts]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, depth))
        if len(bm.faces) == len(pts) + 1: bm.faces.new([v for v in bm.verts if v.co.z < 0])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .7], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); k.setdefault('grain', 1); return s.bm(bm, at, rot, **k)
    def rock(s, r, at, sq=(1, 1, 1), sub=2, **k):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); D = [(Vector([random.gauss(0, 1) for _ in range(3)]).normalized(), random.uniform(.62, .95)) for _ in range(9)]
        for v in bm.verts:
            for d, l in D: # chop flat faces off a ball
                e = v.co.dot(d) - l
                if e > 0: v.co -= d * e
            v.co = Vector((v.co.x * sq[0], v.co.y * sq[1], v.co.z * sq[2])) * r
        return s.bm(bm, at, (random.random() * 6, random.random() * 6, 0), **k)

def arrays(M, smooth=52, ground=False, reach=None):
    V = [Vector(v) for v in M.V]; FN, AR = [], []
    for f in M.F:
        n = Vector((0, 0, 0)); p0 = V[f[0]]
        for i in range(1, len(f) - 1): n += (V[f[i]] - p0).cross(V[f[i + 1]] - p0)
        AR.append(n.length); FN.append(n.normalized() if n.length > 1e-12 else Vector((0, 1, 0)))
    at = {}; key = [tuple(round(c, 4) for c in v) for v in V]; cos = math.cos(math.radians(smooth))
    for i, f in enumerate(M.F):
        for c in f: at.setdefault((key[c], M.L[i]), []).append(i)
    out, idx, seen = [], [], {}
    for i, f in enumerate(M.F):
        cs = []
        for j, c in enumerate(f):
            n = Vector((0, 0, 0))
            for q in at[(key[c], M.L[i])]:
                if FN[q].dot(FN[i]) > cos: n += FN[q] * AR[q]
            n = n.normalized() if n.length > 1e-12 else FN[i]; u = M.UV[i][j]; k = (c, tuple(round(x, 2) for x in n), round(u[0], 3), round(u[1], 3), M.L[i])
            if k not in seen: seen[k] = len(out); out.append((V[c], n, u, M.C[i][j], M.L[i]))
            cs.append(seen[k])
        for j in range(1, len(cs) - 1): idx += [cs[0], cs[j], cs[j + 1]]
    pos, nr = np.array([o[0][:] for o in out], np.float32), np.array([o[1][:] for o in out], np.float32); uv = np.array([o[2] for o in out], np.float32); col = np.array([o[3] for o in out], np.float32); lay = np.array([o[4] for o in out]); idx = np.array(idx)
    return dict(pos=pos, nrm=nr, uv=uv, col=shade(pos, nr, idx.reshape(-1, 3), col, lay, ground, reach), lay=lay, idx=idx)
def shade(pos, nr, tri, col, lay, ground, reach):
    size = float(np.linalg.norm(pos.max(0) - pos.min(0))); reach = reach or size * .28; vs = [Vector(p) for p in pos]; fs = [tuple(int(a) for a in t) for t in tri]
    if ground: b = len(vs); g = size * 2; y = float(pos[:, 1].min()) - .002; vs += [Vector((-g, y, -g)), Vector((g, y, -g)), Vector((g, y, g)), Vector((-g, y, g))]; fs += [(b, b + 2, b + 1), (b, b + 3, b + 2)]
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0); dirs = []
    for i in range(28): z = (i + .5) / 28; r = math.sqrt(1 - z * z); a = i * 2.39996; dirs.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
    A = np.ones(len(pos))
    for i in range(len(pos)):
        n = Vector(nr[i]); q = n.to_track_quat('Z', 'Y'); o = Vector(pos[i]) + n * size * .002; h = w = 0
        for d in dirs:
            e = tree.ray_cast(o, q @ d, reach); w += d.z
            if e[0] is not None: h += d.z * (1 - (e[3] / reach) ** .7 * .8)
        A[i] = 1 - h / w
    A = np.clip(A * 1.12, 0, 1)[:, None] ** 1.35; return col * np.where((lay == GLOW)[:, None], 1, .16 + .84 * A)

PACK = {}
def put(name, M, **k): PACK[name] = arrays(M, **k); print(name, len(PACK[name]['pos']), 'verts', len(PACK[name]['idx']) // 3, 'tris', flush=True)
st = dict(layer=STEEL, tint=(.3, .31, .34)); RX = (PI / 2, 0, 0) # RX lays a turned part along +z

# ---- Item crate: slatted freight box, rope round it, something bright inside ----
def shoe(M, r, tint=GOLD):
    out, inn = [], []; n = 18
    for i in range(n + 1): a = -PI / 2 + .42 + (2 * PI - .84) * i / n; w = .17 + .1 * math.sin(PI * i / n); out.append((math.cos(a) * r * .92 * (1 + w), math.sin(a) * r * 1.08 * (1 + w))); inn.append((math.cos(a) * r * .92 * (1 - w), math.sin(a) * r * 1.08 * (1 - w)))
    M.extrude(out + inn[::-1], r * .24, bevel=r * .05, layer=STEEL, tint=tint)
    for i in (3, 5, 7, 11, 13, 15): p = [(a + b) / 2 for a, b in zip(out[i], inn[i])]; M.box((r * .15, r * .09, r * .27), (*p, 0), (0, 0, math.atan2(p[1], p[0]) - PI / 2), bevel=0, layer=STEEL, tint=(.03, .025, .02))
    return M
def crate():
    M = Model(); H = .62; T = dict(layer=WOOD, tint=(1.0, .62, .36), bevel=.014)
    for ax in range(3):
        a, b = [(2, 1), (0, 2), (0, 1)][ax] # board length axis, stacking axis
        for sg in (-1, 1):
            for i in range(5):
                sz, at = [0, 0, 0], [0, 0, 0]; g = random.uniform(.7, 1.15); sz[ax] = .035; sz[a] = 1.2 + random.uniform(-.02, .02); sz[b] = .212 + random.uniform(-.012, .006); at[ax] = sg * (H - .03); at[b] = (i - 2) * .246 + random.uniform(-.008, .008)
                M.box(sz, at, (random.uniform(-.012, .012),) * 3, bevel=.01, layer=WOOD, tint=(1.5 * g, 1.02 * g, .62 * g), grain=a)
    for x in (-1, 1):
        for y in (-1, 1):
            M.box((.12, 1.3, .12), (x * .6, 0, y * .6), **T); M.box((1.3, .12, .12), (0, x * .6, y * .6), **T); M.box((.12, .12, 1.3), (x * .6, y * .6, 0), **T)
            for z in (-1, 1):
                for a in range(3): sz = [.2, .2, .2]; sz[a] = .012; p = [x * .575, y * .575, z * .575]; e = (x, y, z)[a]; p[a] = e * .668; M.box(sz, p, bevel=.004, layer=RUST, tint=(.8, .75, .75)); q = p[:]; q[a] += e * .012; M.box((.035,) * 3, q, bevel=.01, layer=STEEL, tint=IRON)
    M.box((1.14, 1.14, 1.14), bevel=0, layer=GLOW, tint=(1, .5, .12))
    for a in range(4): S = shoe(Model(), .25); S.V = [(x, y, z + .69) for x, y, z in S.V]; M.merge(S, rot=(0, a * PI / 2, 0)) # nailed to each side: the badge that says "pick me up"
    R, r = .69, .63; pts = [(R, r), (r, R), (-r, R), (-R, r), (-R, -r), (-r, -R), (r, -R), (R, -r)]
    for z in (-.4, .4): M.tube([(x, y, z + random.uniform(-.01, .01)) for x, y in pts], .03, 7, closed=True, tint=(1, .78, .5))
    return M
put('crate', crate(), reach=.3); put('horseshoe', shoe(Model(), .42))
# ---- Barrel wreckage ----
M = Model(); n = 9; V, F = [], []
for i in range(n + 1):
    t = i / n * 2 - 1; w = .085 * (1 - .18 * t * t); b = -.1 * t * t
    for x, z in ((-w, -.018), (w, -.018), (w, .018), (-w, .018)): V.append((x, t * .55, z + b - x * x * 2))
for i in range(n): b = i * 4; F += [[b + j, b + (j + 1) % 4, b + 4 + (j + 1) % 4, b + 4 + j] for j in range(4)]
F += [[3, 2, 1, 0], [n * 4 + q for q in range(4)]]; M.add(V, F, layer=WOOD, tint=(1.15, .72, .42)); put('stave', M)
put('hoop', Model().lathe([(.44, -.035), (.46, -.035), (.47, .035), (.45, .035), (.44, -.035)], 20, layer=RUST, tint=(.75, .7, .7)))
# ---- Dynamite ----
M = Model()
for x, y in ((-.16, 0), (.16, 0), (0, .275)): M.lathe([(.13, -.48), (.15, -.465), (.152, .465), (.13, .48)], 14, (x, y, 0), RX, layer=LEATHER, tint=(.78, .09, .045)); M.lathe([(.153, -.09), (.154, .09)], 14, (x, y, .16), RX, layer=LEATHER, tint=(1.1, .92, .65)); M.tube([(x, y, .46), (x * .7, y + .06, .56), (0, .28, .64)], .018, 5, tint=(.6, .5, .4))
for z in (-.24, -.29, .33): M.tube([(math.cos(a) * .33, .1 + math.sin(a) * (.36 if math.sin(a) > 0 else .27), z) for a in [i / 14 * 2 * PI for i in range(14)]], .022, 6, closed=True, tint=(.9, .75, .5))
M.tube([(0, .28, .62), (.02, .36, .74), (.07, .48, .76), (.04, .6, .7)], .02, 5, tint=(.9, .8, .6)); M.rock(.05, (.04, .62, .7), sub=1, layer=GLOW, tint=(1, .7, .25)); put('dynamite', M)
# ---- Lasso ----
M = Model(); ring = lambda n: [q / n * 2 * PI for q in range(n)]
for i in range(5): R = .46 - (i % 3) * .035; e = .05 * math.sin(i * 2.1); M.tube([(math.cos(a) * R * (1 + .05 * math.sin(a * 2 + i)) + e, i * .062 + .025 * math.sin(a * 3 + i * 1.7), math.sin(a) * R + e * .5) for a in ring(26)], .036, 7, closed=True, tint=(1, .8, .5))
M.tube([(.4, .3, .1), (.52, .24, .22), (.62, .1, .4), (.58, .02, .62), (.4, .01, .72)], .036, 7, tint=(1, .8, .5)); M.torus(.055, .02, (.4, .02, .75), (0, 0, PI / 2), n=10, m=6, tint=(.9, .7, .45)); M.tube([(.36 + .055 * math.cos(a), .16 + .17 * math.sin(a), .08) for a in ring(12)], .022, 6, closed=True, layer=LEATHER, tint=(.4, .2, .1)); put('lasso', M)
# ---- Sheriff's star ----
M = Model(); pts = [(math.cos(i / 10 * 2 * PI + PI / 2) * (.24 if i % 2 else .56), math.sin(i / 10 * 2 * PI + PI / 2) * (.24 if i % 2 else .56)) for i in range(10)]; M.extrude(pts, .1, bevel=.03, layer=STEEL, tint=GOLD)
for i in range(5): a = i / 5 * 2 * PI + PI / 2; M.lathe([(.02, -.07), (.075, -.04), (.075, .04), (.02, .07)], 10, (math.cos(a) * .59, math.sin(a) * .59, 0), RX, layer=STEEL, tint=GOLD)
M.torus(.2, .018, (0, 0, .05), RX, n=22, m=6, layer=STEEL, tint=BRASS); M.extrude([(x * .3, y * .3) for x, y in pts], .13, layer=STEEL, tint=(.5, .27, .08), bevel=.01); put('star', M)
# ---- Whiskey ----
M = Model(); M.lathe([(.12, -.42), (.2, -.41), (.215, -.38), (.215, .02), (.2, .1), (.12, .2), (.075, .26), (.068, .42), (.085, .425), (.085, .47), (.06, .475)], 20, layer=GLOSS, tint=(.42, .13, .02)); M.lathe([(.218, -.3), (.2185, -.02)], 20, layer=LEATHER, tint=(1.35, 1.1, .75))
for y in (-.24, -.12): M.lathe([(.2195, y), (.2195, y + .035)], 20, layer=LEATHER, tint=(.25, .05, .03))
M.cyl(.055, .12, (0, .52, 0), n=10, layer=PLAIN, tint=(.6, .38, .2)); put('bottle', M)
# ---- Guns, muzzle along +z. Side profiles are drawn (x forward, y up) and then turned. ----
TURN = (0, -PI / 2, 0); M = Model(); m = Model()
M.lathe([(.045, .1), (.052, .11), (.047, .74), (.03, .75), (.026, .7)], 14, (0, .12, 0), RX, **st); M.lathe([(.022, .16), (.022, .66), (.012, .67)], 8, (.03, .052, 0), RX, **st); M.box((.012, .035, .05), (0, .18, .71), bevel=.004, **st); M.lathe([(.06, -.115), (.092, -.1), (.092, .07), (.075, .1)], 18, (0, .09, 0), RX, **st)
for a in ring(6): M.lathe([(.022, -.02), (.024, .08), (.005, .1)], 7, (math.cos(a) * .092, .09 + math.sin(a) * .092, 0), RX, layer=STEEL, tint=(.07, .07, .075))
m.extrude([(-.2, .2), (.12, .2), (.12, .175), (-.12, .175), (-.12, -.01), (.12, -.01), (.12, -.05), (-.1, -.06), (-.2, -.04), (-.25, .04), (-.24, .14)], .09, bevel=.012, **st); m.extrude([(-.2, .12), (-.23, .04), (-.18, -.05), (-.2, -.16), (-.27, -.3), (-.33, -.4), (-.41, -.44), (-.46, -.4), (-.42, -.28), (-.36, -.15), (-.31, -.02), (-.28, .1)], .105, bevel=.03, layer=STAIN, tint=(1.1, .6, .4))
m.tube([(-.13, -.05, 0), (-.12, -.13, 0), (-.05, -.165, 0), (.03, -.13, 0), (.05, -.05, 0)], .013, 6, layer=STEEL, tint=BRASS); m.tube([(-.05, -.05, 0), (-.03, -.09, 0), (-.05, -.125, 0)], .011, 5, **st); m.tube([(-.2, .12, 0), (-.26, .2, 0), (-.31, .245, 0), (-.35, .24, 0)], lambda t: .026 - t * .01, 6, **st)
M.merge(m, rot=TURN); put('sixshooter', Model().merge(M, k=1.25))
M = Model(); m = Model(); dk = dict(layer=STEEL, tint=(.26, .26, .29)); stock = dict(layer=STAIN, tint=(1.05, .55, .35), grain=0)
for x in (-.043, .043): M.lathe([(.05, -.05), (.042, .1), (.036, .95), (.04, .96), (.04, .985), (.026, .985), (.024, .9)], 12, (x, .1, 0), RX, **dk)
m.extrude([(-.28, .02), (-.24, .13), (-.05, .15), (-.03, .03), (-.05, 0), (-.2, -.02)], .15, bevel=.015, layer=STEEL, tint=BRASS); m.extrude([(-.26, .115), (-.4, .1), (-.56, .06), (-.95, .04), (-.99, -.22), (-.6, -.09), (-.42, -.02), (-.26, 0)], .1, bevel=.03, **stock); m.extrude([(-.02, .075), (.4, .085), (.42, .05), (.34, .015), (0, 0)], .12, bevel=.025, **stock); m.tube([(-.24, -.01, 0), (-.22, -.09, 0), (-.13, -.1, 0), (-.08, 0, 0)], .012, 6, **dk)
for z in (-.04, .04): m.tube([(-.2, .13, z), (-.25, .2, z), (-.3, .22, z)], lambda t: .022 - t * .008, 6, **dk)
for x in (.46, .5): m.box((.02, .09, .19), (x, .1, 0), bevel=.005, layer=STEEL, tint=BRASS)
m.box((.03, .27, .11), (-.985, -.09, 0), (0, 0, .15), bevel=.008, layer=STEEL, tint=IRON); M.merge(m, rot=TURN); put('shotgun', M)
# ---- Carrots ----
def carrot(M, at=(0, 0, 0), tilt=0):
    m = Model(); prof = [(.004, -.52), (.03, -.46), (.055, -.38), (.09, -.2), (.13, 0), (.165, .22), (.175, .32), (.15, .4), (.07, .425)]; P = []
    for a, b in zip(prof, prof[1:]): P += [a, ((a[0] + b[0]) / 2 * .96, (a[1] + b[1]) / 2)]
    m.lathe(P + [prof[-1]], 13, layer=PLAIN, tint=(1.0, .3, .04), wob=.03)
    for i in range(9):
        a = i * 2.4; o = .05 + .05 * (i % 3); h = .3 + random.random() * .2; path = [(math.cos(a) * o * q * (1 + q * 1.6), .4 + h * q, math.sin(a) * o * q * (1 + q * 1.6)) for q in (0, .35, .7, 1)]; m.tube(path, lambda t: .016 - t * .01, 4, layer=PLAIN, tint=(.2, .36, .07))
        for q in range(3): p = Vector(path[q + 1]); d = Vector((math.cos(a + 1.4), .7, math.sin(a + 1.4))) * .1; e = Vector((math.cos(a - 1.4), .7, math.sin(a - 1.4))) * .1; up = Vector((0, .07, 0)); m.add([p, p + d, p + d * .7 + up, p + e, p + e * .7 + up], [[0, 1, 2], [2, 1, 0], [0, 4, 3], [3, 4, 0]], layer=PLAIN, tint=(.17, .33, .06))
    return M.merge(m, at, (0, 0, tilt))
put('carrot', carrot(Model())); M = Model(); carrot(M, (-.24, 0, 0), .22); carrot(M, (0, .05, .1), 0); carrot(M, (.24, 0, 0), -.22); M.torus(.24, .025, (0, .4, .04), n=16, m=6, tint=(.9, .7, .45)); put('carrots', M)
# ---- Tumbleweed ----
M = Model(); rv = lambda s=1: Vector([random.gauss(0, s) for _ in range(3)])
for i in range(74):
    d = rv().normalized(); e = d.cross(rv()).normalized(); R = random.uniform(.48, .82); a0 = random.random() * .5; ln = random.uniform(.9, 2.2); pts = [(d * math.cos(a0 + ln * q / 7) + e * math.sin(a0 + ln * q / 7)) * R * (.55 + .45 * min(1, q / 3)) + rv(.022) for q in range(8)]; g = random.uniform(.6, 1.2); M.tube(pts, lambda t, w=random.uniform(.009, .02): w * (1.15 - t * .7), 3, layer=PLAIN, tint=(.42 * g, .27 * g, .12 * g))
put('tumbleweed', M, reach=1.2)
# ---- Rattlesnake: coil, raised neck, rattle. The sculpted head is joined on below. ----
def snake():
    M = Model(); n = 92; P = []; A = PI * 4.7
    for i in range(n):
        t = i / (n - 1)
        if t < .74: a = t / .74 * A; R = .74 - t * .56; P.append((math.cos(a) * R, .1 + max(0, t - .15) * .34, math.sin(a) * R * .95)); b = P[-1]
        else: q = (t - .74) / .26; P.append((b[0] * (1 - q), b[1] + q ** .8 * .62, b[2] * (1 - q) - math.sin(q * PI) * .17 + q * q * .16))
    P = [tuple(sum(P[min(n - 1, max(0, i + k))][c] for k in (-2, -1, 0, 1, 2)) / 5 for c in range(3)) for i in range(n)]
    def pat(t, j): # diamonds down the back, pale belly, banded tail
        back = 1 - abs(((j + .25) % 1) - .5) * 2; dia = abs(((t * 30) % 1) - .5) * 1.8 + back * .9
        if t < .1: return (.08, .06, .05) if int(t * 90) % 2 else (.6, .54, .42)
        return (.62, .5, .33) if back > .75 else (.1, .06, .035) if .55 < dia < .95 else (.44, .29, .14)
    M.tube(P, lambda t: .035 + .085 * math.sin(min(1, t * 1.9) * PI / 2) * (1 - max(0, t - .72) * 1.15), 11, layer=LEATHER, tints=pat); T = Vector((0, .9, -.45))
    for i in range(7): M.lathe([(.014, -.026), (.034 - i * .0025, -.012), (.03 - i * .0025, .018), (.014, .026)], 8, Vector(P[0]) + T * (i * .052 + .02), (-.45, 0, 0), layer=PLAIN, tint=(.75, .6, .36))
    return M, P[-1]
SN, SNH = snake()

# ---- Mine cart ----
def wheel(M, x, y, z, r, w=.09, spokes=8, tint=IRON, layer=RUST):
    m = Model(); m.lathe([(r * .82, -w * .4), (r * .96, -w * .5), (r, -w * .3), (r, w * .3), (r * 1.06, w * .5), (r * .82, w * .5), (r * .82, -w * .4)], 24 if r > .4 else 16, layer=layer, tint=tint); m.lathe([(r * .1, -w * .8), (r * .2, -w * .6), (r * .2, w * .6), (r * .1, w * .9)], 10, layer=STEEL, tint=BRASS)
    for a in ring(spokes): m.box((r * .72, w * .4, r * .12), (math.cos(a) * r * .5, 0, math.sin(a) * r * .5), (0, -a, 0), bevel=0, layer=layer, tint=tint)
    return M.merge(m, (x, y, z), (0, 0, PI / 2 if x < 0 else -PI / 2))
def cart():
    M = Model(); W = dict(layer=WOOD, tint=(.95, .66, .44), bevel=.012); R = dict(layer=RUST, bevel=.008)
    for e in (-1, 1):
        for i in range(4): M.box((.045, .2, 2.0 + i * .06), (e * (.6 + i * .045), .72 + i * .205, 0), (0, 0, -e * .21), grain=2, **W); M.box((1.26 + i * .09, .2, .045), (0, .72 + i * .205, e * (.96 + i * .03)), (e * .14, 0, 0), grain=0, **W)
        for z in (-.9, -.3, .3, .9): M.box((.025, .92, .09), (e * .705, 1.03, z), (0, 0, -e * .21), **R)
        for x in (-.55, .55): M.box((.09, .92, .025), (x, 1.03, e * 1.04), (e * .14, 0, 0), **R)
        M.box((.07, .08, 2.3), (e * .81, 1.47, 0), **R); M.box((1.66, .08, .07), (0, 1.47, e * 1.11), **R); M.box((.12, .14, 2.3), (e * .38, .52, 0), layer=WOOD, tint=(.6, .42, .3)); M.cyl(.09, .16, (0, .52, e * 1.2), RX, layer=RUST, n=10)
        for x in (-.62, .62): wheel(M, x, .3, e * .6, .3)
        M.cyl(.04, 1.3, (0, .3, e * .6), (0, 0, PI / 2), layer=RUST, n=8)
    M.box((1.2, .06, 1.95), (0, .62, 0), layer=WOOD, tint=(.5, .4, .3), bevel=0)
    for i in range(38): x, z = random.uniform(-.62, .62), random.uniform(-.9, .9); g = i % 4 == 0; r = random.uniform(.13, .27); M.rock(r, (x, 1.38 + .3 * (1 - (x / .7) ** 2) * (1 - z ** 2) - r * .3, z), layer=STEEL if g else PLAIN, tint=GOLD if g else (.17, .13, .1), sub=1)
    M.box((.15, .22, .13), (0, 1.12, 1.26), **R); M.cyl(.055, .03, (0, 1.12, 1.335), RX, layer=GLOW, tint=(1, .72, .32), n=12); return M.torus(.075, .014, (0, 1.12, 1.33), RX, n=14, m=5, layer=STEEL, tint=BRASS)
put('cart', cart(), ground=True, reach=.8, smooth=58)
# ---- Locomotive: an old American 4-4-0, nose along +z ----
def loco():
    M = Model(); BLK = dict(layer=PAINT, tint=(.17, .17, .19)); RED = dict(layer=PAINT, tint=(.62, .12, .07)); BR = dict(layer=STEEL, tint=BRASS); RU = dict(layer=RUST, tint=(.42, .38, .38)); OAK = dict(layer=STAIN, tint=(1, .6, .4)); B = (0, 1.62, 0)
    M.lathe([(.55, -.95), (.6, -.9), (.6, 1.42), (.62, 1.44)], 26, B, RX, **BLK); M.lathe([(.655, 1.4), (.66, 1.42), (.66, 2.0), (.63, 2.05), (.5, 2.06), (.48, 2.1), (.2, 2.13), (.05, 2.14)], 26, B, RX, **RU); M.torus(.5, .02, (0, 1.62, 2.08), RX, n=26, m=6, **BR); M.box((.5, .05, .05), (0, 1.62, 2.13), layer=RUST, bevel=.01)
    for z in (-.55, -.05, .45, .95): M.lathe([(.605, z - .03), (.616, z - .025), (.616, z + .025), (.605, z + .03)], 26, B, RX, **BR)
    M.lathe([(.2, 0), (.19, .12), (.17, .5), (.2, .55), (.46, .95), (.47, 1.0), (.3, 1.24), (.31, 1.27), (.24, 1.27), (.2, 1.0)], 20, (0, 2.2, 1.68), **RU); M.torus(.47, .022, (0, 3.18, 1.68), n=22, m=6, **BR)
    M.lathe([(.27, 0), (.25, .08), (.23, .3), (.18, .42), (.05, .47)], 18, (0, 2.17, .2), **BR); M.lathe([(.22, 0), (.2, .22), (.12, .33), (.02, .35)], 16, (0, 2.17, .8), **BLK); M.lathe([(.12, 0), (.1, .1), (.06, .17), (.01, .19)], 12, (0, 2.42, 1.18), **BR); M.tube([(-.13, 2.18, 1.18), (-.13, 2.55, 1.18), (0, 2.66, 1.18), (.13, 2.55, 1.18), (.13, 2.18, 1.18)], .02, 6, **BR)
    M.box((.42, .46, .36), (0, 2.5, 2.1), **BLK); M.box((.5, .05, .44), (0, 2.76, 2.1), **RED); M.cyl(.17, .05, (0, 2.5, 2.3), RX, n=20, layer=GLOW, tint=(1, .78, .42)); M.torus(.18, .03, (0, 2.5, 2.3), RX, n=22, m=7, **BR); M.box((.3, .06, .4), (0, 2.25, 2.08), layer=RUST)
    for e in (-1, 1): M.box((.12, .22, 4.2), (e * .46, .92, .1), layer=RUST, tint=(.5, .45, .45)); M.box((.3, .05, 2.6), (e * .72, 1.15, .1), layer=WOOD, tint=(.7, .5, .35), grain=2); M.lathe([(.16, -.32), (.2, -.3), (.2, .3), (.16, .32)], 14, (e * .74, .78, 1.55), RX, **BLK); M.lathe([(.205, -.05), (.205, .05)], 14, (e * .74, .78, 1.55), RX, **BR); M.tube([(e * .66, 1.98, 1.4), (e * .66, 1.98, -.8)], .018, 6, **BR)
    M.box((1.6, .26, .16), (0, .86, 2.22), **RED)
    for i in range(9): x = (i - 4) * .19; M.tube([(x * .95, .92, 2.3), (x, .22, 2.36 + (1 - abs(x) / .85) * .62)], .035, 6, **RED)
    M.tube([(-.78, .2, 2.4), (-.4, .2, 2.72), (0, .2, 3.02), (.4, .2, 2.72), (.78, .2, 2.4)], .045, 6, layer=RUST)
    M.box((1.62, .1, 1.5), (0, 1.0, -1.55), layer=WOOD, grain=0); M.box((1.5, 1.0, .08), (0, 1.5, -.92), **RED); M.box((1.7, .09, 1.75), (0, 3.02, -1.55), **BLK)
    for e in (-1, 1):
        M.box((.07, .95, 1.42), (e * .76, 1.52, -1.55), **RED); M.cyl(.2, .03, (e * .805, 1.52, -1.55), (0, 0, PI / 2), n=18, **BR); M.box((.08, .1, 1.42), (e * .76, 2.94, -1.55), **OAK); M.box((.1, .03, 1.75), (e * .85, 3.06, -1.55), **BR)
        for y in (1.16, 1.88): M.box((.03, .06, 1.3), (e * .8, y, -1.55), **BR)
        for z in (-.9, -1.55, -2.2): M.box((.08, 1.05, .08), (e * .76, 2.48, z), **OAK)
        for z in (1.35, 2.0): wheel(M, e * .56, .32, z, .32, .1, 7, tint=(.55, .5, .5))
    M.box((.55, .5, .04), (0, 1.4, -.99), layer=GLOW, tint=(1, .32, .06))
    for y in (1.12, 1.68): M.box((.66, .08, .07), (0, y, -1.0), layer=RUST)
    return M
put('loco', loco(), ground=True, reach=.9); M = Model(); M.cyl(.05, 1.2, rot=(0, 0, PI / 2), layer=RUST, n=8)
for e in (-1, 1): wheel(M, e * .6, 0, 0, .56, .12, 11, tint=(.62, .13, .08), layer=PAINT); M.box((.06, .34, .2), (e * .67, .08, 0), layer=RUST); M.cyl(.05, .12, (e * .72, .22, 0), (0, 0, PI / 2), layer=STEEL, tint=BRASS, n=10)
put('axle', M); M = Model(); [M.box((.05, .1, 1.32), (e * .75, 0, 0), layer=STEEL, tint=(.6, .6, .62), bevel=.01) for e in (-1, 1)]; put('rod', M)
# ---- Rolling stock: 6.2 m, centred ----
def frame(M, L=6.2):
    M.box((2.1, .22, L), (0, .98, 0), layer=WOOD, tint=(.55, .42, .32), grain=2)
    for e in (-1, 1):
        for z in (-L * .34, L * .34):
            M.box((.14, .28, 1.5), (e * .78, .6, z), layer=RUST)
            for q in (-.48, .48): wheel(M, e * .72, .42, z + q, .42, .12, 6, tint=(.5, .45, .45))
        M.cyl(.14, .3, (0, .98, e * (L / 2 + .1)), RX, layer=RUST, n=10)
    return M
def boxcar(tint):
    M = frame(Model()); T = lambda a, b: dict(bevel=.012, layer=WOOD, tint=[c * random.uniform(a, b) for c in tint], grain=1)
    for e in (-1, 1):
        for i in range(26):
            z = (i - 12.5) * .236
            if abs(z) > .8: M.box((.05, 2.2, .225), (e * 1.18, 2.2, z), **T(.75, 1.15))
        for i in range(7): M.box((.05, 2.1, .225), (e * 1.25, 2.17, (i - 3) * .232), **T(.6, .95))
        for s in (-1, 1): M.box((.04, .1, 2.3), (e * 1.285, 2.17, 0), (s * .9, 0, 0), layer=RUST)
        for i in range(10): M.box((.235, 2.3, .05), ((i - 4.5) * .238, 2.25, e * 3.08), **T(.75, 1.15))
        for z in (-3.05, -.86, .86, 3.05): M.box((.09, 2.3, .11), (e * 1.2, 2.22, z), **T(.65, .7))
        for y in range(6): M.box((.05, .035, .4), (e * 1.27, 1.35 + y * .36, 2.72), layer=RUST, bevel=.005)
        M.box((.07, .07, 3.4), (e * 1.27, 3.27, 0), layer=RUST)
        for i in range(27): M.box((1.42, .05, .23), (e * .68, 3.5, (i - 13) * .236), (0, 0, -e * .22), layer=WOOD, tint=(.7, .6, .52), grain=0, bevel=0)
    return M.box((.4, .06, 6.3), (0, 3.72, 0), layer=WOOD, tint=(.8, .65, .5), grain=2)
put('boxcar', boxcar((1.05, .34, .22)), ground=True, reach=1.2); put('boxcar2', boxcar((.6, .66, .52)), ground=True, reach=1.2)
M = frame(Model())
for e in (-1, 1):
    for z in (-2.7, -.9, .9, 2.7): M.box((.12, 1.5, .12), (e * 1.02, 1.8, z), layer=WOOD, tint=(.8, .6, .4))
for i, (x, y, q) in enumerate([(-.7, 1.42, .33), (0, 1.42, .34), (.7, 1.42, .33), (-.36, 2.0, .32), (.35, 2.02, .33), (0, 2.58, .31)]): M.lathe([(q * .9, -2.95), (q, -2.9), (q * .97, 0), (q * .92, 2.8), (q * .85, 2.86)], 13, (x, y, random.uniform(-.1, .1)), RX, layer=WOOD, tint=(.62, .42, .28), wob=.03)
for z in (-1.7, 1.7): M.tube([(-1.08, 1.2, z), (-1.0, 1.8, z), (-.6, 2.4, z), (-.2, 2.9, z), (.2, 2.9, z), (.6, 2.4, z), (1.0, 1.8, z), (1.08, 1.2, z)], .03, 6, layer=RUST)
put('logcar', M, ground=True, reach=1.2); M = frame(Model(), 4.6); BK = dict(layer=PAINT, tint=(.2, .2, .22))
for e in (-1, 1): M.box((.08, 1.2, 4.4), (e * .98, 1.7, 0), **BK); M.box((2.0, 1.2, .08), (0, 1.7, e * 2.2), **BK); M.box((.1, .08, 4.5), (e * 1.0, 2.32, 0), layer=RUST)
for i in range(60): x, z = random.uniform(-.85, .85), random.uniform(-2, 2); r = random.uniform(.2, .36); M.rock(r, (x, 2.2 + .35 * (1 - x * x) - r * .2, z), layer=PLAIN, tint=(.05, .048, .05), sub=1)
put('tender', M, ground=True, reach=1.0)
# ---- Loot: gold bars and nuggets heaped round the chest ----
M = Model()
for i in range(46): a = random.random() * 2 * PI; q = random.random() ** .6 * .85; r = random.uniform(.05, .13); M.rock(r, (math.cos(a) * q, r * .5 + max(0, .22 * (1 - q)), math.sin(a) * q * .75 + .15), layer=STEEL, tint=GOLD, sub=1)
for x, y, z, a in [(-.55, .06, .45, .3), (-.3, .06, .6, -.2), (-.42, .17, .52, .9), (.5, .06, .5, .5), (.62, .06, .28, -.4), (.55, .17, .42, .1)]: M.box((.3, .1, .13), (x, y, z), (0, a, 0), bevel=.012, taper=(.85, .75), layer=STEEL, tint=GOLD)
put('gold', M, ground=True, smooth=74)

# ---- Sculpted animals: thin the body, keep horns, hooves and eyes as made ----
def decimate(v, f, ratio):
    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], f.tolist()); ob = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(ob); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = ratio
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); r = np.array([x.co[:] for x in e.vertices]), np.array([t.vertices[:] for t in e.loop_triangles]), np.array([x.normal[:] for x in e.vertices]); bpy.data.objects.remove(ob); return r
def animal(name, target, tile=.5, reach=.55, ground=True):
    d = np.load(f'{WORK}/{name}.npz'); v, f, c, l = d['v'], d['f'], d['c'], d['l']; split = int(d['nbody']); fb = f[(f < split).all(1)]; ft = f[(f >= split).any(1)] - split; V, T, N = decimate(v[:split], fb, target / len(fb)); tv = v[split:]; tn = np.zeros_like(tv)
    if len(ft): a = np.cross(tv[ft[:, 1]] - tv[ft[:, 0]], tv[ft[:, 2]] - tv[ft[:, 0]]); [np.add.at(tn, ft[:, k], a) for k in range(3)]; tn /= np.maximum(np.linalg.norm(tn, axis=1)[:, None], 1e-9)
    kd = KDTree(split); [kd.insert(p, i) for i, p in enumerate(v[:split])]; kd.balance(); near = np.array([kd.find(p)[1] for p in V]); pick = np.concatenate([near, np.arange(split, len(v))]); P = np.concatenate([V, tv]); NN = np.concatenate([N, tn]); F = np.concatenate([T, ft + len(V)])
    side = np.abs(NN[:, 0]) > .55; run = P[:, 2] * .8 - P[:, 1] * .45; uv = np.stack([np.where(side, P[:, 1] * .8, P[:, 0]), run], 1) / tile # hair runs back and down
    PACK[name] = dict(pos=P.astype(np.float32), nrm=NN, uv=uv.astype(np.float32), col=shade(P, NN, F, c[pick], l[pick], ground, reach), lay=l[pick], idx=F.reshape(-1), si=d['si'][pick], sw=d['sw'][pick], heads=d['heads'], parent=d['parent']); print(name, len(P), len(F), flush=True)
animal('longhorn', 5200); animal('buffalo', 6200); animal('snakehead', 1500, .15, .1, False)
for n, t in (('driver_coat', 1500), ('driver_skin', 600), ('driver_hat', 700)): animal(n, t, ground=False, reach=.3)
for n in ('snakehead', 'driver_coat', 'driver_skin', 'driver_hat'): [PACK[n].pop(k) for k in ('si', 'sw', 'heads', 'parent')]
h = PACK.pop('snakehead'); s = arrays(SN, ground=True, reach=.5); ca, sa = math.cos(.12), math.sin(.12); R = lambda p: np.stack([p[:, 0], p[:, 1] * ca - p[:, 2] * sa, p[:, 1] * sa + p[:, 2] * ca], 1); h['pos'] = R(h['pos']) * 1.75 + np.array(SNH) + [0, .02, .16]; h['nrm'] = R(h['nrm']); h['idx'] = h['idx'] + len(s['pos']); PACK['snake'] = {k: np.concatenate([s[k], h[k]]) for k in s}

# ---- Scanned models ----
def scan(name, file, tris, fit):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(); bpy.ops.import_scene.gltf(filepath=file); obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']; P, N, U, I = [], [], [], []; full = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs)
    for o in obs: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / full); md.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    for o in obs:
        m = o.evaluated_get(dg).to_mesh(); m.calc_loop_triangles(); W = o.matrix_world; NM = W.to_3x3().inverted().transposed(); uvl = m.uv_layers.active.data; seen = {}
        for t in m.loop_triangles:
            for li, vi in zip(t.loops, t.vertices):
                u = uvl[li].uv; n = m.corner_normals[li].vector; k = (vi, round(u[0], 4), round(u[1], 4), tuple(round(x, 1) for x in n))
                if k not in seen: q = W @ m.vertices[vi].co; w = (NM @ n).normalized(); seen[k] = len(P); P.append((q.x, q.z, -q.y)); N.append((w.x, w.z, -w.y)); U.append((u[0], u[1]))
                I.append(seen[k])
    P = np.array(P, np.float32); lo, hi = P.min(0), P.max(0); P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * (fit / (hi[1] - lo[1])); N = np.array(N); I = np.array(I); PACK[name] = dict(pos=P.astype(np.float32), nrm=N, uv=np.array(U, np.float32), col=shade(P, N, I.reshape(-1, 3), np.ones((len(P), 3)), np.zeros(len(P)), True, .6), lay=np.zeros(len(P)), idx=I); print(name, len(P), len(I) // 3, P.min(0), P.max(0), flush=True)
scan('barrel', f'{PH}/wine_barrel_01/wine_barrel_01.gltf', 6200, 1.12); scan('chest', f'{PH}/treasure_chest/treasure_chest.gltf', 5200, .78)

# ---- Pack ----
blob = bytearray(); J = {}
def w(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for n, d in PACK.items():
    c = np.sqrt(np.clip(d['col'] / 2, 0, 1)); q = np.concatenate([c * 255, d['lay'][:, None]], 1).round().astype(np.uint8); nr = np.concatenate([d['nrm'], np.zeros((len(d['nrm']), 1))], 1); big = len(d['pos']) > 65535
    e = dict(n=len(d['pos']), i=len(d['idx']), pos=w(d['pos'].astype(np.float32)), nrm=w((nr * 127).round().astype(np.int8)), uv=w(d['uv'].astype(np.float32)), col=w(q), idx=w(d['idx'].astype(np.uint32 if big else np.uint16)), big=big)
    if 'si' in d: s4 = (d['sw'] * 255).round().astype(int); s4[:, 0] += 255 - s4.sum(1); e.update(si=w(d['si'].astype(np.uint8)), sw=w(s4.clip(0, 255).astype(np.uint8)), heads=np.round(d['heads'], 4).tolist(), parent=d['parent'].tolist())
    J[n] = e
open(f'{OUT}/pack.bin', 'wb').write(blob); json.dump(J, open(f'{OUT}/pack.json', 'w')); print('PACK', len(blob) / 1e6, 'MB')
