# Builds the race horse and rider (Blender, background). Usage: blender -b --python build.py -- bay-horse.glb human_base_meshes_bundle.blend outdir
# Game space: x left, y up, z forward, in the skeleton's bind pose. Blender space here is the same numbers as (x, -z, y).
import bpy, bmesh, sys, json, math, numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]; HORSE, HUMAN, OUT = A[:3]
rng = np.random.default_rng(4)

BONES = ['lean','pivot','body','hips','chest','neck1','neckm','neck2','head','jaw','earL','earR','mane1','mane2','mane3','tail1','tail2','tail3','tail4','tail5',
 'shL','fuL','fkL','ffL','shR','fuR','fkR','ffR','huL','hsL','hkL','hfL','huR','hsR','hkR','hfR',
 'seat','spine','ribs','rhead','scarf','scarf2','auL','alL','ahL','auR','alR','ahR','luL','llL','lfL','luR','llR','lfR',
 'coatL1','coatL2','coatL3','coatR1','coatR2','coatR3','cape1','cape2']
BI = {n: i for i, n in enumerate(BONES)}
ZONES = ['duster','trousers','hat','bandana','leather','tan','skin','shirt','metal','blanket','roll','fur','hair','hoof','eye','band']
Z = {n: i for i, n in enumerate(ZONES)}
MATS = {'duster':'cloth','trousers':'cloth','hat':'cloth','bandana':'cloth','shirt':'cloth','blanket':'cloth','roll':'cloth','leather':'leather','tan':'leather','skin':'leather','metal':'leather','band':'leather','fur':'fur','hoof':'fur','eye':'fur','hair':'hair'}

g2b = lambda p: Vector((p[0], -p[2], p[1]))
def toG(co): co = np.asarray(co); return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
def toB(co): co = np.asarray(co); return np.stack([co[:, 0], -co[:, 2], co[:, 1]], 1)

parts = []  # {v(game), f(tris), w(n x bones), uv, shade, zone}
def add(v, f, w, zone, shade=None, uv=None, name=''):
    v = np.asarray(v, float); f = np.asarray(f, int); n = len(v)
    if isinstance(w, dict): W = np.zeros((n, len(BONES))); [W.__setitem__((slice(None), BI[k]), q) for k, q in w.items()]; w = W
    parts.append(dict(v=v, f=f, w=np.asarray(w, float), zone=zone, shade=np.ones(n) if shade is None else np.broadcast_to(np.asarray(shade, float), (n,)).copy(), uv=uv, name=name or zone))
def tri(polys):
    o = []
    for p in polys:
        for k in range(1, len(p) - 1): o.append((p[0], p[k], p[k + 1]))
    return o
def mesh(name, v_b, faces):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in v_b], [], [tuple(int(i) for i in q) for q in faces]); m.update(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def evald(o):
    dg = bpy.context.evaluated_depsgraph_get(); m = o.evaluated_get(dg).to_mesh(); v = np.array([tuple(o.matrix_world @ q.co) for q in m.vertices]); f = [tuple(p.vertices) for p in m.polygons]; o.evaluated_get(dg).to_mesh_clear(); return v, f
def apply(o):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def bvh(v_b, f): return BVHTree.FromPolygons([tuple(p) for p in v_b], [tuple(q) for q in f])
def grid(nu, nv, fn, wrap=False, flip=False):
    v = [fn(i / (nu if wrap else nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]; f = []
    for j in range(nv - 1):
        for i in range(nu if wrap else nu - 1):
            a, b, c, d = j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i; f.append((a, d, c, b) if flip else (a, b, c, d))
    return np.array(v, float), f
def tube(path, rad, n=7, squash=1.0, closed=False):
    P = [Vector(p) for p in path]; v = []; m = len(P); up = Vector((0.02, 1, 0.05)).normalized()
    for i, p in enumerate(P):
        t = ((P[(i + 1) % m] - P[i - 1]) if closed else (P[min(m - 1, i + 1)] - P[max(0, i - 1)])).normalized(); s = t.cross(up); s = s.normalized() if s.length > .1 else t.cross(Vector((1, 0, 0))).normalized(); q = s.cross(t); r = rad[i] if hasattr(rad, '__len__') else rad
        for k in range(n): a = k / n * math.tau; v.append(p + s * math.cos(a) * r + q * math.sin(a) * r * squash)
    f = [];
    for j in range(m if closed else m - 1):
        for k in range(n): a, b = j * n + k, j * n + (k + 1) % n; J = ((j + 1) % m) * n; f.append((a, J + k, J + (k + 1) % n, b))
    if not closed: f.append(tuple(range(n))); f.append(tuple((m - 1) * n + k for k in reversed(range(n))))
    return np.array([tuple(p) for p in v]), f
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

# ================================================================= horse
import os, pickle; os.makedirs(OUT, exist_ok=True); CACHE = OUT + '/horse.pickle' # our own intermediate, safe to delete
RISE = .12 # how far the saddle lifts the rider above the skeleton's old seat
FRESH = not os.path.exists(CACHE)
bpy.ops.wm.read_factory_settings(use_empty=True)
if FRESH:
    bpy.ops.import_scene.gltf(filepath=HORSE)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
    NAME = {'Root':'body','Hips':'hips','Spine':'body','Chest':'chest','Neck1':'neck1','Neck2':'neckm','Neck3':'neck2','Head':'head','Jaw':'jaw','Ear_L':'earL','Ear_R':'earR','Tail1':'tail1','Tail2':'tail2','Tail3':'tail3','Tail4':'tail4','Tail5':'tail5'}
    for s in 'LR': NAME.update({f'Front_Upper_{s}':'sh'+s, f'Front_Lower_{s}':'fu'+s, f'Front_Cannon_{s}':'fk'+s, f'Front_Hoof_{s}':'ff'+s, f'Hind_Upper_{s}':'hu'+s, f'Hind_Lower_{s}':'hs'+s, f'Hind_Cannon_{s}':'hk'+s, f'Hind_Hoof_{s}':'hf'+s})
    KEEP = {'Coat': .36, 'Hair': .26, 'Hoof': .5, 'Hoof_Light': .5, 'Eye_Brown': .3, 'Sole': 1, 'Shoe': .4}
    src = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.vertex_groups]
    if len(src) == 1 and len(src[0].data.materials) > 1:
        bpy.context.view_layer.objects.active = src[0]; src[0].select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT'); src = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.vertex_groups]
    hskin = None; crest = None
    for o in src:
        mat = o.data.materials[0].name.split('.')[0] if o.data.materials else ''
        if mat not in KEEP: continue
        if KEEP[mat] < 1: 
            bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
            d = o.modifiers.new('d', 'DECIMATE'); d.ratio = KEEP[mat]; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
        me = o.data; me.calc_loop_triangles(); mw = o.matrix_world; uvl = me.uv_layers.active; ca = me.color_attributes[0] if me.color_attributes else None
        key = {}; V = []; UV = []; C = []; W = []; F = []
        vw = []
        for q in me.vertices:
            r = np.zeros(len(BONES))
            for g in q.groups:
                n = NAME.get(o.vertex_groups[g.group].name)
                if n: r[BI[n]] += g.weight
            vw.append(r / max(r.sum(), 1e-6))
        for t in me.loop_triangles:
            f = []
            for li in t.loops:
                vi = me.loops[li].vertex_index; uv = tuple(np.round(uvl.data[li].uv, 4)) if uvl else (0, 0); k = (vi, uv)
                if k not in key:
                    key[k] = len(V); V.append(tuple(mw @ me.vertices[vi].co)); UV.append(uv); W.append(vw[vi])
                    C.append(tuple((ca.data[li] if ca.domain == 'CORNER' else ca.data[vi]).color[:3]) if ca else (1, 1, 1))
                f.append(key[k])
            F.append(f)
        V = toG(np.array(V)); W = np.array(W); C = np.array(C); lum = C @ [.3, .59, .11]
        if mat == 'Coat': hskin = (V, F); red = C[:, 0] - C[:, 2]; print('COATCOL', C.min(0), C.max(0), C.mean(0)); horse_col = C
        if mat == 'Hair': # hair hanging off the neck gets its own bones so it can fly
            for i, p in enumerate(V):
                if p[2] < 0.35 or W[i][[BI[b] for b in ('tail1','tail2','tail3','tail4','tail5')]].sum() > .01: continue
                cy = np.interp(p[2], [.35, .55, .8, 1.0, 1.2], [1.60, 1.76, 1.99, 2.14, 2.22]); dn = float(np.clip((cy - p[1]) / .3, 0, 1)); b = 'mane1' if p[2] < .68 else 'mane2' if p[2] < .92 else 'mane3'
                if p[2] < 1.12: W[i] *= 1 - .85 * dn; W[i][BI[b]] += .85 * dn
        zone = {'Coat':'fur','Hair':'hair','Eye_Brown':'eye','Shoe':'metal'}.get(mat, 'hoof')
        # fur: shade carries how dark the source paint is, so any coat colour can be laid over it with its black points kept
        add(V, F, W, zone, np.clip(lum / max(1e-3, np.percentile(lum, 70)), 0, 1.6) if mat == 'Coat' else np.full(len(V), .9), np.array(UV), mat)
    pickle.dump((parts, hskin), open(CACHE, 'wb'))
else: parts[:], hskin = pickle.load(open(CACHE, 'rb'))
hv, hf = hskin; HB = bvh(toB(hv), hf)
def hit(o, d): # ray in game space against the horse
    r = HB.ray_cast(g2b(o), g2b(d).normalized()); return None if r[0] is None else np.array([r[0].x, r[0].z, -r[0].y])
def back(z): return hit((0, 3, z), (0, -1, 0))[1]
print('BACK', [(round(z, 2), round(back(z), 3)) for z in (-.7, -.5, -.3, -.1, .1, .3, .45)])
AXIS = 1.18
def wrap(z, a, off): # point on the barrel: a = angle from straight up, + = left
    c = np.array([0, AXIS, z]); d = np.array([math.sin(a), math.cos(a), 0]); p = hit(c + d * 2, -d); p = c + d * .33 if p is None else p; return p + d * off
trunk = lambda v: (lambda b: np.stack([b if n == 'chest' else 1 - b if n == 'body' else np.zeros(len(b)) for n in BONES], 1))(sst(.05, .5, v[:, 2]))

# ---- tack
def pad(z0, z1, amax, off, zone, nu=25, nv=15, thick=.012, taper=0., wave=0., shade=None):
    def fn(u, v): z = z0 + (z1 - z0) * v; a = (u * 2 - 1) * amax * (1 - taper * abs(v * 2 - 1) ** 3); e = min(1, 6 * min(u, 1 - u, v, 1 - v)); return wrap(z, a, off * (.35 + .65 * e) + wave * math.sin(z * 31 + a * 5) * e)
    v, f = grid(nu, nv, fn); add(v, tri(f), trunk(v), zone, shade(v) if shade else None)
stripes = lambda v: np.where(np.abs(((v[:, 2] + .1) * 7) % 1 - .5) < .16, .45, 1.) 
pad(-.62, .27, 1.62, .022, 'blanket', 41, 27, wave=.003, shade=stripes)
pad(-.46, .20, 1.12, .058, 'leather', 33, 19, taper=.12)
B0 = back(-.1)
def seatfn(u, v): # the tree: swell and horn in front, dished seat, high cantle
    z = -.36 + .60 * v; a = (u * 2 - 1); prof = .055 + .13 * math.exp(-((v - .02) / .11) ** 2) + .10 * math.exp(-((v - .92) / .09) ** 2); w = .19 + .05 * math.exp(-((v - .02) / .2) ** 2) - .05 * sst(.55, .85, v) + .05 * sst(.85, 1, v)
    return np.array([a * w, back(z) + .02 + prof * (1 - abs(a) ** 2.6) - .05 * abs(a) ** 3, z - .05 * (1 - a * a) * (v < .15)])
v, f = grid(17, 21, seatfn, flip=True); add(v, tri(f), trunk(v), 'tan', .8 + .2 * sst(.0, .12, np.abs(v[:, 0])))
hz = .20; v, f = tube([(0, back(hz) + .12, hz), (0, back(hz) + .2, hz + .02), (0, back(hz) + .245, hz + .035), (0, back(hz) + .26, hz + .04)], [.03, .024, .045, .035], 10); add(v, tri(f), trunk(v), 'leather')
for s in (1, -1):
    # fender, stirrup leather, stirrup
    def fen(u, v, s=s): a = s * (.55 + .95 * v); p = wrap(-.05 + (u - .5) * (.26 - .1 * v) + .1 * v, a, .062); return p
    v, f = grid(9, 13, fen, flip=s > 0); add(v, tri(f), trunk(v), 'tan', .85)
    # saddlebags
    c = wrap(-.50, s * 1.12, .075)
    def rbox(sz, r, at):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(Matrix.Diagonal((sz[0], sz[2], sz[1], 1))); m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 4; o.modifiers.new('t', 'TRIANGULATE'); apply(o); v = toG([tuple(q.co) for q in o.data.vertices]); f = [tuple(q.vertices) for q in o.data.polygons]; bpy.data.objects.remove(o); return v + at, f
    bag, bagf = rbox((.13, .27, .27), .05, c); flap, flapf = rbox((.15, .15, .285), .045, c + np.array([s * .004, .068, 0])); f = [*bagf, *[tuple(i + len(bag) for i in t) for t in flapf]]; v = np.concatenate([bag, flap])
    a = -s * .33; R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); v = (v - c) @ R.T + c; add(v, f, {'hips': .55, 'body': .45}, 'leather', np.r_[np.full(len(bag), 1.05), np.full(len(flap), .8)])
# rifle in its scabbard, right side
pa, pb = wrap(.24, -1.02, .1), wrap(-.42, -1.45, .1); pa[1] += .06; P = [pa + (pb - pa) * t for t in np.linspace(0, 1, 9)]; v, f = tube(P, [.052, .05, .046, .042, .038, .036, .034, .03, .02], 9, 1.0); add(v, tri(f), trunk(v), 'leather', .9)
d = (pa - pb) / np.linalg.norm(pa - pb); v, f = tube([pa - d * .03, pa + d * .08, pa + d * .17 + np.array([0, .015, 0]), pa + d * .3 + np.array([0, -.01, 0])], [.024, .026, .022, .04], 8, .6); add(v, tri(f), trunk(v), 'tan', .55)
def loop(pts, r, zone, w, sq=1.0, closed=True): v, f = tube(pts, r, 6, sq, closed); add(v, tri(f), w(v) if callable(w) else w, zone)
loop([wrap(.17, a, .014) for a in np.linspace(0, math.tau, 41)[:-1]], .02, 'leather', trunk, .5)
def ring(c, n, k, off): # strap hugging the horse around centre c, in the plane with normal n
    n = Vector(n).normalized(); u = n.orthogonal().normalized(); q = n.cross(u); o = []
    for a in np.linspace(0, math.tau, k + 1)[:-1]: d = u * math.cos(a) + q * math.sin(a); p = hit(np.array(c) + np.array(d) * .8, -np.array(d)); 
    for a in np.linspace(0, math.tau, k + 1)[:-1]:
        d = np.array(u * math.cos(a) + q * math.sin(a)); p = hit(np.array(c) + d * .5, -d); o.append((np.array(c) + d * .1 if p is None else p) + d * off)
    return o
HD, JW = np.array([0, 2.02, 1.18]), np.array([0, 1.70, 1.46]); ax = JW - HD
loop(ring(HD + ax * .62, ax, 24, .006), .011, 'leather', {'head': 1}, .5); loop(ring(HD + ax * .12, ax + np.array([0, -.1, .25]), 24, .006), .011, 'leather', {'head': 1}, .5)
bit = []
for s in (1, -1):
    r = ring(HD + ax * .62, ax, 24, .012); q = max(r, key=lambda p: p[0] * s); r2 = ring(HD + ax * .12, ax + np.array([0, -.1, .25]), 24, .01); q2 = max(r2, key=lambda p: p[0] * s); bit.append((s, q)); loop([q + (q2 - q) * t + np.array([s * .012 * math.sin(math.pi * t), 0, 0]) for t in np.linspace(0, 1, 7)], .01, 'leather', {'head': 1}, .5, False)
    loop([q + np.array([s * .012, .035 * math.cos(a), .035 * math.sin(a)]) for a in np.linspace(0, math.tau, 13)[:-1]], .006, 'metal', {'head': 1})
ch = [wrap(.02 + .0, s * 1.05, .03) for s in (1,)]
bp = []
for t in np.linspace(-1, 1, 25): # breast collar
    a = t * 1.75; d = np.array([math.sin(a), 0, math.cos(a)]); o = np.array([0, 1.27 + .07 * abs(t), .35]); p = hit(o + d * 1.2, -d); bp.append(p + d * .01)
loop(bp, .017, 'leather', {'chest': 1}, .5, False)

for p in parts: p['v'][:, 1] -= RISE
hv = hv.copy(); hv[:, 1] -= RISE; HB = bvh(toB(hv), hf); bit = [(s, q - np.array([0, RISE, 0])) for s, q in bit]; AXIS = 1.18 - RISE
# ================================================================= rider: real body, moved into the riding pose
def cap(name): 
    with bpy.data.libraries.load(HUMAN, link=False) as (a, b): b.objects = [n for n in a.objects if n.startswith(name)]
    for o in b.objects:
        if o: bpy.context.scene.collection.objects.link(o)
    return [o for o in b.objects if o]
hum = cap('GEO-body_male_realistic'); body = next(o for o in hum if '.eye' not in o.name)
for m in list(body.modifiers): body.modifiers.remove(m)
bpy.context.view_layer.update(); bv = np.array([tuple(body.matrix_world @ q.co) for q in body.data.vertices]); cx = (bv[:, 0].min() + bv[:, 0].max()) / 2; bv[:, 0] -= cx; bf = [tuple(p.vertices) for p in body.data.polygons]; bv = toG(bv); bv[:, 2] += 0
H = bv[:, 1].max(); print('BODY', H, bv.min(0), bv.max(0))
S0 = {'seat': ((0, .93, .02), (0, 1.05, .02)), 'spine': ((0, 1.05, .02), (0, 1.25, .01)), 'ribs': ((0, 1.25, .01), (0, 1.47, .0)), 'rhead': ((0, 1.50, .02), (0, 1.70, .05))}
D0 = {'seat': ((0, 1.66, -.06), (0, 1.78, -.055)), 'spine': ((0, 1.76, -.05), (0, 1.98, -.02)), 'ribs': ((0, 1.98, -.02), (0, 2.21, .0)), 'rhead': ((0, 2.26, .03), (0, 2.46, .06))}
for s, x in (('L', 1), ('R', -1)):
    S0.update({'au'+s: ((.175*x, 1.40, .0), (.285*x, 1.135, -.01)), 'al'+s: ((.285*x, 1.135, -.01), (.375*x, .925, .055)), 'ah'+s: ((.375*x, .925, .055), (.42*x, .80, .11)), 'lu'+s: ((.095*x, .90, .0), (.135*x, .49, .01)), 'll'+s: ((.135*x, .49, .01), (.165*x, .09, -.04)), 'lf'+s: ((.165*x, .09, -.04), (.19*x, .02, .12))})
    D0.update({'au'+s: ((.20*x, 2.15, .0), (.33*x, 1.93, .1)), 'al'+s: ((.33*x, 1.93, .1), (.19*x, 1.88, .30)), 'ah'+s: ((.19*x, 1.88, .30), (.14*x, 1.87, .43)), 'lu'+s: ((.12*x, 1.68, -.02), (.35*x, 1.42, .25)), 'll'+s: ((.35*x, 1.42, .25), (.385*x, .99, .06)), 'lf'+s: ((.385*x, .99, .06), (.40*x, .955, .235))})
RB = list(S0); segd = []
for b in RB:
    a, e = map(np.array, S0[b]); d = e - a; t = np.clip(((bv - a) @ d) / (d @ d), 0, 1); segd.append(np.linalg.norm(bv - (a + t[:, None] * d), axis=1))
segd = np.array(segd).T
for i, b in enumerate(RB): # keep arms off the torso and legs off each other
    s = 1 if b.endswith('L') else -1 if b.endswith('R') else 0
    if s: segd[:, i] += np.where(bv[:, 0] * s < 0, .5, 0)
    if b[:2] in ('au', 'al', 'ah'): segd[:, i] += .5 * (1 - sst(.13, .20, np.abs(bv[:, 0]) + np.clip(bv[:, 1] - 1.33, -.4, .07) * .4))
    if b in ('seat', 'spine', 'ribs', 'rhead'): segd[:, i] -= .055
    if b[:2] in ('lu', 'll', 'lf'): segd[:, i] += .4 * sst(.90, 1.0, bv[:, 1])
bw = 1 / np.maximum(segd, .012) ** 5; bw /= bw.sum(1, keepdims=True)
adj = [[] for _ in bv]
for p in bf:
    for i in range(len(p)): adj[p[i]].append(p[i - 1]); adj[p[i - 1]].append(p[i])
for _ in range(9): bw = np.array([.45 * bw[i] + .55 * bw[adj[i]].mean(0) if adj[i] else bw[i] for i in range(len(bv))])
def align(a, b): # rigid move of a segment, stretched a little along its length to meet the next joint
    (p, q), (r, s) = [tuple(map(Vector, x)) for x in (a, b)]; R = (q - p).rotation_difference(s - r).to_matrix(); k = (s - r).length / (q - p).length; d = (s - r).normalized(); k = max(.8, min(1.25, k)); T = Matrix.Identity(3); 
    for i in range(3):
        for j in range(3): T[i][j] += (k - 1) * d[i] * d[j]
    return np.array(T @ R), np.array(p), np.array(r)
Mx = [align(S0[b], D0[b]) for b in RB]
# feet and hands: aim by hand so toes point forward and thumbs up
def twist(b, ang): i = RB.index(b); M, p, r = Mx[i]; ax = (Vector(D0[b][1]) - Vector(D0[b][0])).normalized(); Mx[i] = (np.array(Matrix.Rotation(ang, 3, ax)) @ M, p, r)
for s, x in (('L', 1), ('R', -1)): twist('al'+s, -x * .7); twist('ah'+s, -x * 1.0)
def pose(v, w): 
    o = np.zeros_like(v)
    for i, (M, p, r) in enumerate(Mx): o += w[:, i:i + 1] * ((v - p) @ M.T + r)
    return o
# close the hands into fists round the reins while they're still flat
for s, x in (('L', 1), ('R', -1)):
    a, e = map(np.array, S0['ah'+s]); d = (e - a) / np.linalg.norm(e - a); t = (bv - a) @ d; k = sst(.085, .17, t) * (bv[:, 0] * x > .3); c = a + d * .09
    palm = np.array([-x * .8, -.2, .0]); palm -= d * (palm @ d); palm /= np.linalg.norm(palm); axv = np.cross(d, palm)
    for i in np.where(k > .001)[0]: bv[i] = np.array(Matrix.Rotation(1.9 * k[i], 3, Vector(axv)) @ Vector(bv[i] - c)) + c
pv = pose(bv, bw); FW = np.zeros((len(pv), len(BONES)))
for i, b in enumerate(RB): FW[:, BI[b]] += bw[:, i]
dom = np.array(RB)[bw.argmax(1)]
bo = mesh('rb', toB(pv), bf); bpy.context.view_layer.update()
from mathutils.kdtree import KDTree
BODYT = bvh(toB(pv), bf)
kd = KDTree(len(pv)); [kd.insert(g2b(p), i) for i, p in enumerate(pv)]; kd.balance()
def near(v): # borrow the body's weights
    o = np.zeros((len(v), len(BONES)))
    for i, p in enumerate(v):
        for (_, j, dd) in kd.find_n(g2b(p), 6): o[i] += FW[j] / (dd + .01)
    return o / o.sum(1, keepdims=True)
def shell(sel, off, voxel, smooth=4, zone='trousers', target=2500, folds=0., shade=None, cloth=None):
    keep = {i for i in range(len(pv)) if sel[i]}; fs = [p for p in bf if all(i in keep for i in p)]; ids = sorted({i for p in fs for i in p}); mp = {i: k for k, i in enumerate(ids)}
    bo.data.update(); nrm = np.array([tuple(q.normal) for q in bo.data.vertices]); ov = off[ids] if hasattr(off, '__len__') else np.full(len(ids), off); o = mesh('sh', toB(pv)[ids] + nrm[ids] * ov[:, None], [tuple(mp[i] for i in p) for p in fs])
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(b, faces=[q for q in b.faces if len(q.verts) > 4]); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; m = o.modifiers.new('m', 'SMOOTH'); m.iterations = smooth; m.factor = .5; apply(o)
    b = bmesh.new(); b.from_mesh(o.data); gone = []
    for q in b.verts:
        c, n, _, d = BODYT.find_nearest(q.co)
        if c is not None and (q.co - c).dot(n) < -.004: gone.append(q)
    bmesh.ops.delete(b, geom=gone, context='VERTS')
    for _ in range(6): bmesh.ops.smooth_vert(b, verts=[q for q in b.verts if q.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    b.to_mesh(o.data); b.free()
    if cloth: cloth(o)
    if folds: 
        me = o.data; me.update()
        for q in me.vertices: p = q.co; n = noise.noise(Vector((p.x * 9, p.y * 9, p.z * 26))) + .6 * noise.noise(Vector((p.x * 21, p.y * 21, p.z * 48))); q.co += q.normal * n * folds
        m = o.modifiers.new('m', 'SMOOTH'); m.iterations = 1; apply(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target * 2 / max(1, len(o.data.polygons) * 2)); t = o.modifiers.new('t', 'TRIANGULATE'); apply(o)
    v = toG([tuple(q.co) for q in o.data.vertices]); f = [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o); add(v, f, near(v), zone, shade(v) if shade else None); return v
isin = lambda *n: np.isin(dom, n)
legs = isin('luL','luR','llL','llR','seat','lfL','lfR'); y = pv[:, 1]
# skin: head and neck
sk = isin('rhead') | ((dom == 'ribs') & (pv[:, 1] > 2.13) & (np.abs(pv[:, 0]) < .12)); ids = np.where(sk)[0]; mp = {i: k for k, i in enumerate(ids)}
stub = lambda v: 1 - .38 * sst(2.44, 2.36, v[:, 1]) * sst(.03, .08, v[:, 2])
o = mesh('hd', toB(pv)[ids], [tuple(mp[i] for i in p) for p in bf if all(sk[i] for i in p)]); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .42; o.modifiers.new('t', 'TRIANGULATE'); apply(o); v = toG([tuple(q.co) for q in o.data.vertices]); add(v, [tuple(p.vertices) for p in o.data.polygons], near(v), 'skin', stub(v)); HEAD = v
shell(isin('ahL','ahR') | (isin('alL','alR') & (segd[:, RB.index('ahL')] < .1)) | (isin('alL','alR') & (segd[:, RB.index('ahR')] < .1)), .006, .0075, 2, 'leather', 900)
shell(isin('luL','luR','llL','llR','seat','spine'), .017, .013, 5, 'trousers', 1500, folds=.007)
bt = isin('llL','llR','lfL','lfR') & (y < 1.36); shell(bt, np.where(y < 1.03, .017, .026), .010, 9, 'leather', 1700, folds=.002, shade=lambda v: .8 + .3 * sst(1.0, 1.3, v[:, 1]))
for s, x in (('L', 1), ('R', -1)): # spur and stirrup
    h = np.array(D0['lf'+s][0]); hd = np.array([0, 0, -1.]); v, f = tube([h + np.array([x * .055 * math.cos(a), -.0, -.075 * math.sin(a) + .02]) for a in np.linspace(0, math.pi, 9)] , .007, 5); add(v, tri(f), {'lf'+s: 1}, 'metal'); v, f = tube([h + hd * .05, h + hd * .1], .007, 5); add(v, tri(f), {'lf'+s: 1}, 'metal')
    c = h + hd * .115; v, f = grid(12, 2, lambda u, q: c + np.array([(q - .5) * .006, math.cos(u * math.tau) * (.026 if round(u * 12) % 2 else .013), math.sin(u * math.tau) * (.026 if round(u * 12) % 2 else .013)]), wrap=True); add(v, tri(f) + tri([tuple(range(12))]), {'lf'+s: 1}, 'metal')
    t = h + np.array([0, -.075, .13]); loop([t + np.array([math.sin(a) * .072, .095 + -.105 * math.cos(a), 0]) for a in np.linspace(-2.5, 2.5, 15)], .014, 'tan', {'body': 1}, 1.2); v, f = tube([t + np.array([0, .19, 0]), t * .5 + np.array(D0['lu'+s][1]) * .5 + np.array([x * .01, 0, -.02]), wrap(-.02, x * .9, .07)], .016, 5, .4); add(v, tri(f), {'body': 1}, 'leather')

# ---- duster: body of the coat, draped by a real cloth solve
colr = bo.copy(); colr.data = bo.data.copy(); bpy.context.scene.collection.objects.link(colr); cm = colr.modifiers.new('c', 'COLLISION'); colr.collision.thickness_outer = .012
def drape(o):
    n = len(o.data.vertices); g = o.vertex_groups.new(name='pin'); co = toG([tuple(q.co) for q in o.data.vertices])
    for i, p in enumerate(co):
        a = max(sst(2.16, 2.21, p[1]), max(float(sst(.085, .03, np.linalg.norm(p - np.array(D0['al'+s][1])))) for s in 'LR'), float(sst(1.80, 1.75, p[1])) * .9); 
        if a > 0: g.add([i], float(a), 'REPLACE')
    c = o.modifiers.new('c', 'CLOTH'); s = c.settings; s.quality = 7; s.mass = .5; s.tension_stiffness = 22; s.compression_stiffness = 14; s.shear_stiffness = 8; s.bending_stiffness = .6; s.shrink_min = -.04; s.vertex_group_mass = 'pin'; c.collision_settings.distance_min = .008; c.collision_settings.use_self_collision = False; c.point_cache.frame_end = 34
    for fr in range(1, 35): bpy.context.scene.frame_set(fr)
    apply(o); m = o.modifiers.new('m', 'SMOOTH'); m.iterations = 1; apply(o)
coat = isin('spine','ribs','auL','auR','alL','alR') & (pv[:, 1] > 1.74) & (pv[:, 1] < 2.24) & ~((dom == 'ribs') & (pv[:, 1] > 2.2) & (np.abs(pv[:, 0]) < .055))
front = lambda v: 1 - .75 * (np.abs(v[:, 0]) < .035) * (v[:, 2] > .05)
shell(coat, .036, .012, 5, 'duster', 5200, folds=.0035, shade=front, cloth=drape)

# ---- coat tails and shoulder cape: pinned cloth in the wind, over the horse
col2 = mesh('hc', toB(np.concatenate([p['v'] for p in parts if p['name'] in ('Coat', 'blanket', 'leather', 'tan', 'roll')])), [tuple(i + sum(len(q['v']) for q in [p for p in parts if p['name'] in ('Coat', 'blanket', 'leather', 'tan', 'roll')][:k]) for i in t) for k, p in enumerate([p for p in parts if p['name'] in ('Coat', 'blanket', 'leather', 'tan', 'roll')]) for t in p['f']]); col2.modifiers.new('c', 'COLLISION'); col2.collision.thickness_outer = .014
bpy.ops.object.effector_add(type='WIND'); wind = bpy.context.object; wind.field.type = 'WIND'; wind.field.strength = 700; wind.field.flow = .4; wind.field.noise = 3; wind.rotation_euler = (-math.pi / 2 + .32, 0, 0)
def sheet(fn, nu, nv, pinrow, frames, zone, wfn, off=.0, thick=.008, target=None, sub=1):
    v, f = grid(nu, nv, fn); o = mesh('cl', toB(v), f); g = o.vertex_groups.new(name='pin'); [g.add([i], 1.0, 'REPLACE') for i in range(nu * pinrow)]
    c = o.modifiers.new('c', 'CLOTH'); s = c.settings; s.quality = 8; s.mass = .35; s.tension_stiffness = 18; s.compression_stiffness = 10; s.shear_stiffness = 6; s.bending_stiffness = .35; s.vertex_group_mass = 'pin'; c.collision_settings.distance_min = .01; c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .008; c.point_cache.frame_end = frames
    for fr in range(1, frames + 1): bpy.context.scene.frame_set(fr)
    apply(o); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 1; t = o.modifiers.new('t', 'SOLIDIFY'); t.thickness = thick; t.offset = 0; o.modifiers.new('x', 'TRIANGULATE'); apply(o)
    r = toG([tuple(q.co) for q in o.data.vertices]); fs = [tuple(p.vertices) for p in o.data.polygons]; vv = np.tile(np.repeat(np.arange(nv), nu) / (nv - 1), 2)[:len(r)] if len(r) >= 2 * nu * nv else None
    if vv is None or len(vv) < len(r): vv = np.concatenate([np.repeat(np.arange(nv), nu) / (nv - 1)] * 3)[:len(r)]
    uu = np.concatenate([np.tile(np.arange(nu), nv) / (nu - 1)] * 3)[:len(r)]; bpy.data.objects.remove(o); add(r, fs, wfn(uu, vv, r), zone, .92 + .08 * np.cos(uu * 60)); return r
def chain(names, root, t): # weights sliding down a chain of bones
    o = np.zeros((len(t), len(BONES))); k = np.clip(t * len(names), 0, len(names) - .001)
    for i, q in enumerate(k): n = int(q); fr = float(sst(0, 1, q - n)); a = root if n == 0 else {names[n - 1]: 1}; 
    for i, q in enumerate(k):
        n = int(q); fr = float(sst(0, 1, q - n)); lo = root if n == 0 else {names[n - 1]: 1.}
        for b, w in lo.items(): o[i, BI[b]] += w * (1 - fr)
        o[i, BI[names[n]]] += fr
    return o
for s, x in (('L', 1), ('R', -1)): # each tail runs from the back vent round to the front of the hip, already flying; bones make it whip
    def tail(u, v, x=x):
        a = math.pi - .03 - u * 2.0; fold = (math.sin(u * 23 + v * 2.2) * .030 + math.sin(u * 41 - v * 3 + 1) * .012) * v ** .7; rx, rz = .195 + .30 * v + fold, .165 + .13 * v + fold
        sag = .16 + .62 * u ** 1.3; back = 1.06 * (1 - .62 * u); return np.array([x * (math.sin(a) * rx + .012 + .05 * v * (1 - u)), 1.89 - sag * v ** 1.15 + .03 * math.sin(v * 7 + u * 4) * v, -.045 + math.cos(a) * rz - back * v ** 1.1])
    v, f = grid(41, 27, tail, flip=x > 0); o = mesh('cl', toB(v), f); t = o.modifiers.new('t', 'SOLIDIFY'); t.thickness = .008; t.offset = 0; o.modifiers.new('x', 'TRIANGULATE'); apply(o); r = toG([tuple(q.co) for q in o.data.vertices]); fs = [tuple(q.vertices) for q in o.data.polygons]; bpy.data.objects.remove(o)
    vv = np.tile(np.repeat(np.arange(27), 41) / 26, 2)[:len(r)]; add(r, fs, chain([f'coat{s}1', f'coat{s}2', f'coat{s}3'], {'spine': .5, 'seat': .5}, vv), 'duster', 1 - .25 * sst(.8, 1, vv), name='tails')
def cape(u, v): a = (u * 2 - 1) * 2.35 + math.pi; rx, rz = .125 + .175 * v ** .75, .105 + .10 * v; return np.array([math.sin(a) * rx * (1 + .03 * math.sin(u * 40) * v), 2.235 - .32 * v + .03 * math.cos(a) * v, -.005 + math.cos(a) * rz - .09 * v * v])
sheet(cape, 49, 17, 2, 40, 'duster', lambda u, v, r: chain(['cape1', 'cape2'], {'ribs': 1.}, np.clip(v * .98, 0, 1)))
# collar, turned up
def collar(u, v): a = (u * 2 - 1) * 2.5 + math.pi; return np.array([math.sin(a) * (.085 + .022 * v), 2.215 + .085 * v - .03 * math.cos(a), .0 + math.cos(a) * (.085 + .02 * v)])
v, f = grid(29, 5, collar); add(v, tri(f), {'ribs': .8, 'rhead': .2}, 'duster', .85, name='collar')
# bandana with loose ends
v, f = grid(25, 7, lambda u, q: np.array([math.sin(u * math.tau) * (.082 + .016 * math.sin(q * 3.1)), 2.235 + .075 * q + .03 * math.cos(u * math.tau) * -.8 + .006 * math.sin(u * 50 + q * 6), .015 + math.cos(u * math.tau) * (.085 + .016 * math.sin(q * 3.1))]), wrap=True, flip=True); add(v, tri(f), {'ribs': .5, 'rhead': .5}, 'bandana', .85 + .15 * np.sin(v[:, 0] * 120))
for x in (-1, 1): v, f = grid(7, 11, lambda u, q: np.array([x * (.012 + .035 * q) + (u - .5) * (.03 + .07 * q * (1.25 - q)), 2.26 - .10 * q - .012 * math.sin(u * 9 + q * 5), -.085 - .30 * q + .014 * math.sin(q * 11 + x)])); add(v, tri(f), chain(['scarf', 'scarf2'], {'ribs': .5, 'rhead': .5}, np.repeat(np.arange(11), 7) / 10), 'bandana', .9)
# belt line under the coat, hat
top = HEAD[:, 1].max(); hc = np.array([0, 0, HEAD[HEAD[:, 1] > top - .1][:, 2].mean()]); hy = top - .085; print('HEADTOP', top, hc)
SL = HEAD[np.abs(HEAD[:, 1] - top + .085) < .025]; HX = (SL[:, 0].max() - SL[:, 0].min()) / 2 + .007; HZ = (SL[:, 2].max() - SL[:, 2].min()) / 2 + .007; hc = np.array([0, 0, (SL[:, 2].max() + SL[:, 2].min()) / 2]); hy = top - .10; print('HEADSIZE', HX, HZ)
for p in parts:
    if p['zone'] == 'skin': q = p['v'][:, 1] > hy + .015; p['v'][q] = p['v'][q] * [.8, 1, .8] + [0, -.02, hc[2] * .2]
def hat(u, v): 
    p = hat0(u, v); d = p - hc; return hc + np.array([d[0] * (HX / .098 if v >= .36 else 1 + (HX / .098 - 1) * v / .36), d[1], d[2] * (HZ / .1137 if v >= .36 else 1 + (HZ / .1137 - 1) * v / .36)])
def hat0(u, v): 
    a = u * math.tau; ca, sa = math.cos(a), math.sin(a); k = 1 + .16 * ca * ca  # longer front to back
    if v < .36: # brim, rolled at the sides and dipped front and back
        t = 1 - v / .36; r = .098 + .15 * t; roll = .075 * t ** 2.1 * sa * sa - .045 * t ** 1.5 * ca * ca + .004 * math.sin(a * 5 + 1); return hc + np.array([sa * r * (1 - .16 * t * t * sa * sa), hy + roll, ca * r * k])
    t = (v - .36) / .64; side = .098 - .012 * sst(0, .7, t); 
    if t < .72: q = t / .72; pinch = 1 - .20 * sst(.35, 1, q) * max(0, ca) ** 1.2 * abs(sa) ** .7; return hc + np.array([sa * side * pinch, hy + .105 * q, ca * side * k * (1 - .10 * q * (ca > 0))])
    q = (t - .72) / .28; r = side * (1 - q); crease = -.045 * math.exp(-(sa * r / .022) ** 2) * sst(0, .5, q); return hc + np.array([sa * r, hy + .105 + .018 * math.sin(q * 1.57) + crease + .012 * (ca * (1 - q)), ca * r * k * .93])
v, f = grid(44, 34, hat, wrap=True, flip=True); add(v, tri(f), {'rhead': 1}, 'hat', .9 + .1 * np.sin(v[:, 1] * 200) * (np.random.rand(len(v)) > .5))
v, f = grid(36, 3, lambda u, q: (lambda p: hc + (p - hc) * np.array([1.03, 1, 1.03]))(hat(u, .36 + .64 * .72 * (.02 + .17 * q))), wrap=True, flip=True); add(v, tri(f), {'rhead': 1}, 'band')
# reins: held at one end by the bit, at the other by the hands
for s, q in bit:
    h = np.array(D0['ah' + ('L' if s > 0 else 'R')][1]); n = 15; P = [q + (h - q) * t + np.array([s * .05 * math.sin(math.pi * t), -.10 * math.sin(math.pi * t), 0]) for t in np.linspace(0, 1, n)]; v, f = tube(P, .008, 5); t = np.repeat(np.linspace(0, 1, n), 5); W = np.zeros((len(v), len(BONES))); W[:, BI['head']] = 1 - t; W[:, BI['ahL' if s > 0 else 'ahR']] = t; add(v, tri(f), W, 'leather', .7)

for p in parts: p['v'][:, 1] += RISE
# ================================================================= shade by nearby geometry, box-map, export
allv = np.concatenate([p['v'] for p in parts]); off = np.cumsum([0] + [len(p['v']) for p in parts]); allf = [tuple(i + off[k] for i in t) for k, p in enumerate(parts) for t in p['f']]; T = bvh(toB(allv), allf)
dirs = [Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)) for z, a in [((i + .5) / 26, i * 2.39996) for i in range(26)]]
for p in parts:
    m = mesh('n', toB(p['v']), p['f']); m.data.update(); n = np.array([tuple(q.normal) for q in m.data.vertices]); bpy.data.objects.remove(m); p['n'] = n; ao = np.ones(len(n))
    for i in range(len(n)):
        N = Vector(n[i]); 
        if N.length < .5: continue
        q = N.to_track_quat('Z', 'Y'); o = g2b(p['v'][i]) + N * .006; h = sum(1 for d in dirs if T.ray_cast(o, q @ d, .55)[0] is not None); ao[i] = 1 - h / len(dirs)
        if p['zone'] in ('hat', 'bandana') or p['name'] == 'collar': q = (-N).to_track_quat('Z', 'Y'); o = g2b(p['v'][i]) - N * .006; ao[i] = max(ao[i], 1 - sum(1 for d in dirs if T.ray_cast(o, q @ d, .55)[0] is not None) / len(dirs))
    p['ao'] = .22 + .78 * ao ** .85
    if p['name'] == 'tails': p['ao'] = np.full(len(ao), .92) # it moves too much for baked shadow
    elif p['zone'] in ('leather', 'tan', 'blanket', 'trousers', 'metal'): p['ao'] = .42 + .58 * ao
def smooth_uv(p):
    v, n, S = p['v'], np.abs(toG(p['n'])), 2.6; ax = n.argmax(1); return np.where((ax == 0)[:, None], v[:, [2, 1]], np.where((ax == 1)[:, None], v[:, [0, 2]], v[:, [0, 1]])) * S
def write(path, ratio):
    groups = []; bufs = {k: [] for k in 'pnucsw'}; idx = []; base = 0
    for mat in ('fur', 'hair', 'cloth', 'leather'):
        start = len(idx)
        for p in parts:
            if MATS[p['zone']] != mat: continue
            v, f, w, uv, sh, ao, n = p['v'], p['f'], p['w'], p['uv'] if p['uv'] is not None else smooth_uv(p), p['shade'], p['ao'], toG(p['n'])
            if ratio < 1 and len(f) > 260: # lighter copy for phones and crowds
                o = mesh('lo', toB(v), f); 
                d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; apply(o); nv = toG([tuple(q.co) for q in o.data.vertices]); f = np.array([tuple(q.vertices) for q in o.data.polygons]); k = KDTree(len(v)); [k.insert(Vector(q), i) for i, q in enumerate(v)]; k.balance(); near_i = [k.find(Vector(q))[1] for q in nv]; o.data.update(); n = toG(np.array([tuple(q.normal) for q in o.data.vertices])); bpy.data.objects.remove(o); v, w, uv, sh, ao = nv, w[near_i], uv[near_i], sh[near_i], ao[near_i]
            t = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, t, 1); tw /= np.maximum(tw.sum(1, keepdims=True), 1e-6)
            bufs['p'].append(v); bufs['n'].append(n); bufs['u'].append(uv); bufs['c'].append(np.stack([np.clip(sh, 0, 1.6) / 1.6 * 255, ao * 255, np.full(len(v), Z[p['zone']]), np.zeros(len(v))], 1)); bufs['s'].append(t); bufs['w'].append(tw * 255); idx.extend((np.asarray(f) + base).ravel().tolist()); base += len(v)
        groups.append([mat, start, len(idx) - start])
    P = np.concatenate(bufs['p']).astype('<f4'); N = np.clip(np.concatenate(bufs['n']) * 127, -127, 127); N = np.concatenate([N, np.zeros((len(N), 1))], 1).astype('i1'); U = np.concatenate(bufs['u']).astype('<f4'); C = np.clip(np.concatenate(bufs['c']), 0, 255).astype('u1'); SI = np.concatenate(bufs['s']).astype('u1'); SW = np.round(np.concatenate(bufs['w'])).astype('u1'); I = np.array(idx, '<u4')
    head = json.dumps(dict(n=len(P), i=len(I), groups=groups, bones=BONES, zones=ZONES)).encode(); head += b' ' * ((4 - len(head) % 4) % 4)
    open(path, 'wb').write(np.array([len(head)], '<u4').tobytes() + head + P.tobytes() + N.tobytes() + U.tobytes() + C.tobytes() + SI.tobytes() + SW.tobytes() + I.tobytes()); print('WROTE', path, len(P), 'verts', len(I) // 3, 'tris', groups)
write(OUT + '/rider.bin', 1); write(OUT + '/rider-lite.bin', .33)
print('ZONETRIS', {z: sum(len(p['f']) for p in parts if p['zone'] == z) for z in ZONES})

# ---- contact sheet of the bind pose
PAL = dict(duster=(.10,.065,.04), trousers=(.05,.05,.055), hat=(.035,.025,.02), bandana=(.35,.03,.02), leather=(.07,.035,.018), tan=(.2,.1,.045), skin=(.42,.24,.16), shirt=(.3,.27,.22), metal=(.4,.38,.35), blanket=(.22,.05,.03), roll=(.22,.17,.1), fur=(.13,.05,.02), hair=(.01,.008,.007), hoof=(.04,.03,.025), eye=(.01,.01,.01), band=(.02,.01,.01))
sc = bpy.context.scene
for o in list(sc.objects): bpy.data.objects.remove(o)
for k, p in enumerate(parts):
    o = mesh('p%d' % k, toB(p['v']), p['f']); [setattr(q, 'use_smooth', True) for q in o.data.polygons]; m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .7 if p['zone'] != 'metal' else .35; at = m.node_tree.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'c'; m.node_tree.links.new(at.outputs['Color'], b.inputs['Base Color']); ca = o.data.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); c = np.array(PAL[p['zone']]); q = (p['shade'] * p['ao'])[:, None] * c; ca.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel()); o.data.materials.append(m)
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .5, .55, 1)
for e, r in ((4.5, (.8, .3, 2.4)), (1.5, (1.0, 0, -.6))): l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = e; l.rotation_euler = r; sc.collection.objects.link(l)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x = 760; sc.render.resolution_y = 640
for n, (e, t, L) in enumerate([((-.9, 2.5, -4.3), (0, 1.5, -.1), 52), ((4.6, 1.8, .1), (0, 1.35, .1), 42), ((-2.4, 2.3, 3.2), (0, 1.6, .2), 42), ((-.7, 2.7, -2.1), (0, 1.95, -.1), 50), ((2.0, 2.3, 1.3), (0, 1.9, .0), 50), ((0, 2.1, -4.5), (0, 1.35, 0), 52)]):
    cam.data.lens = L; cam.location = g2b(e); cam.rotation_euler = (g2b(t) - g2b(e)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/_look{n}.png'; bpy.ops.render.render(write_still=True)
