"""Rock kit: scanned cliffs and boulders made light, and weathered sandstone sculpted from scratch.
Usage: blender -b --factory-startup --python rocks.py -- DOWNLOADS OUT(no extension) [only,these,ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = A[:2]; ONLY = A[2].split(',') if len(A) > 2 else None; K = Pack(); want = lambda i: not ONLY or i in ONLY

# ---- scans: colour of the photo and hollows go into the vertex colour, the game adds fine stone on top ----
def scan(id, src, near, far, turn=0, scale=1, flat=False, drop=.0):
    if not want(id): return
    clear(); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{src}/{src}.gltf'); o = [x for x in bpy.data.objects if x.type == 'MESH'][0]; active(o); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    img = bpy.data.images.load([f'{SRC}/{src}/textures/{f}' for f in os.listdir(f'{SRC}/{src}/textures') if '_diff_' in f][0]); W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., :3] @ [.3, .59, .11]
    k = 6; sm = px[:H // k * k, :W // k * k].reshape(H // k, k, W // k, k).mean((1, 3)); mean = np.median(sm[sm > .02]) # keep only blotches wider than a vertex
    hi_ = o; n0 = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n0 > 220000: decimate(hi_, 220000)
    v = verts(hi_); c = (v.min(0) + v.max(0)) / 2; c[2] = v[:, 2].min() + drop * (v[:, 2].max() - v[:, 2].min()); a = math.radians(turn); R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); setv(hi_, (v - c) @ R.T * scale); T = bvh(hi_); L = []
    for t in (near, far):
        q = decimate(dup(hi_), t); bm = bmesh.new(); bm.from_mesh(q.data); uvl = bm.loops.layers.uv.active; shade = np.ones(len(bm.verts))
        for w in bm.verts:
            s = [sm[int((l[uvl].uv.y % 1) * sm.shape[0]) % sm.shape[0], int((l[uvl].uv.x % 1) * sm.shape[1]) % sm.shape[1]] for l in w.link_loops]
            if s: shade[w.index] = np.mean(s) / mean
        bm.free(); v, n = verts(q), norms(q); ao = occlusion(v, n, T, np.ptp(v, 0).max() * .3); L.append([dict(mat='rock', v=v, n=n, c=np.clip(ao, .12, 1) * np.clip(shade, .35, 1.5) ** .7 * .74, f=tris(q))])
    e = verts(hi_); K.add(id, L, np.percentile(np.hypot(e[:, 0], e[:, 1]), 97), source=f'Poly Haven {src}', tags=['rock', 'scan'])

# ---- sculpted sandstone ----
def weather(o, H, seed, lay=1., crack=1., flute=1., base=.3, passes=2):
    """Wear a smooth block down: bedding ledges low down, long vertical cracks and flutes, shells flaking off, pits."""
    v = verts(o); n = norms(o); U = H / 100. # tuned for a 100 m face
    v += n * ((fbm(v / (34 * U), 3, seed) - .5) * 17 * U)[:, None]; setv(o, v); n = norms(o); v = verts(o); z = v[:, 2] / H; side = 1 - sst(.55, .95, np.abs(n[:, 2]))
    warp = np.stack([fbm(v / (22 * U), 3, seed + k) - .5 for k in (31, 47)], 1) * 16 * U
    q = np.stack([(v[:, 0] + warp[:, 0]) / (19 * U), (v[:, 1] + warp[:, 1]) / (19 * U), v[:, 2] / (105 * U)], 1); a, b, i = worley(q, seed); e = b - a # big joints: slabs stand proud or shy of each other
    D = (i - .5) * 5.2 * U * flute * side - (1 - sst(.0, .085, e)) * 6.5 * U * crack * side
    q2 = np.stack([(v[:, 0] - warp[:, 1]) / (7.5 * U), (v[:, 1] + warp[:, 0]) / (7.5 * U), v[:, 2] / (48 * U)], 1); a, b, i = worley(q2, seed + 5); D -= (1 - sst(.0, .1, b - a)) * 1.7 * U * crack * side * sst(.42, .6, fbm(v / (30 * U), 2, seed + 71)); D += (i - .5) * 1.1 * U * side
    # bedding: harder and softer layers, strongest in the lowest part and near the crown
    zz = (v[:, 2] + (fbm(v / (40 * U), 2, seed + 9) - .5) * 7 * U) / U; ly = lambda f, s: noise(np.stack([zz * f, np.full(len(v), 3.3), np.full(len(v), s * 7.7)], 1), seed + s); band = sst(.35, .65, ly(.16, 1)) * 1.6 + sst(.4, .6, ly(.42, 2)) * .9 + sst(.42, .58, ly(1.05, 3)) * .42; amt = lay * (.28 + 1.25 * (1 - sst(base * .6, base * 1.5, z)) + .55 * sst(.8, .95, z)); D += (band - 1.4) * 2.1 * U * amt * side
    a, b, i = worley(v / (11 * U), seed + 8); D -= (1 - a) ** 2 * 1.5 * U * side * sst(.45, .7, fbm(v / (26 * U), 2, seed + 13)) # hollows where shells have flaked away
    D += (fbm(v / (5.5 * U), 4, seed + 3) - .5) * 2.0 * U + (fbm(v / (1.5 * U), 3, seed + 4) - .5) * .55 * U; setv(o, v + n * D[:, None]); return o
def finish(id, o, near, far, H, tags=(), foot=None, sink=.02):
    v = verts(o); v[:, 2] -= sink * H; setv(o, v); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, -.04 * H), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(o.data); bm.free(); T = bvh(o); L = []
    for t in (near, far):
        q = decimate(dup(o), t); v, n = verts(q), norms(q); ao = occlusion(v, n, T, H * .16, 36) ; big = occlusion(v[::1], n, T, H * .05, 18, 5); L.append([dict(mat='rock', v=v, n=n, c=np.clip(ao, .1, 1) ** 1.1 * np.clip(.35 + .75 * big, 0, 1), f=tris(q))])
    e = verts(o); lo = e[e[:, 2] < H * .12]; K.add(id, L, foot or np.percentile(np.hypot(lo[:, 0], lo[:, 1]), 98), source='sculpted, tools/env/rocks.py', tags=['rock', *tags])
def block(parts, vox): return remesh(join([lump(*p[:2], *p[2:]) for p in parts]), vox)
r = lambda *a: tuple(math.radians(x) for x in a)

SCANS = [('cliff_scan_a', 'mountainside', 9000, 1200, 0, 1), ('cliff_scan_b', 'namaqualand_cliff_01', 7000, 900, 0, 1), ('cliff_scan_c', 'namaqualand_cliff_02', 9000, 1200, 0, 1), ('cliff_scan_d', 'coastal_cliff_02', 11000, 1500, 0, 1), ('ledge_scan', 'rock_face_01', 5000, 700, 0, 1), ('boulder_l', 'namaqualand_boulder_03', 3600, 420, 0, 1), ('boulder_m', 'namaqualand_boulder_02', 3200, 400, 0, 1), ('boulder_s', 'namaqualand_boulder_05', 1800, 220, 0, 1), ('stone_a', 'rock_07', 700, 90, 0, 5), ('stone_b', 'rock_09', 600, 80, 0, 9), ('scree_scan', 'sand_rocks_small_01', 7000, 900, 0, 1)]
for s in SCANS: scan(*s)
if want('tower_a'): # a leaning fin, broad seen from one side, a blade from the other
    clear(); o = block([((0, 0, 40), (27, 17, 58)), ((-6, 1, 62), (17, 13, 40), r(0, 5, 0)), ((17, 2, 26), (22, 16, 40), r(0, 14, 10)), ((33, 0, 10), (20, 15, 24)), ((0, 0, 0), (50, 30, 11))], .95); finish('tower_a', weather(o, 100, 4), 22000, 3200, 100, ['tower'])
if want('tower_b'): # great rounded dome
    clear(); o = block([((0, 0, 18), (48, 34, 46)), ((-22, 4, 14), (34, 27, 34), r(0, -8, 14)), ((28, -4, 12), (34, 28, 32), r(0, 10, -8)), ((0, 0, -2), (70, 46, 10))], .95); finish('tower_b', weather(o, 78, 21, lay=.8), 22000, 3200, 72, ['tower'])
if want('tower_c'): # layered outcrop with pinnacles left standing
    clear(); o = block([((0, 0, 12), (62, 30, 26), r(0, 0, 0), 5, .3), ((-20, 2, 32), (36, 20, 14), r(0, 0, 6), 5, .3), ((-30, 0, 46), (18, 14, 12), r(0, 0, 0), 5, .3), ((14, 3, 42), (5, 6, 14)), ((27, 1, 38), (4, 5, 12), r(0, 5, 0)), ((38, -2, 32), (6, 6, 10)), ((0, 0, -2), (78, 44, 8))], .85); finish('tower_c', weather(o, 60, 33, lay=1.7, crack=.8, flute=.8, base=.8), 22000, 3200, 60, ['tower', 'mesa'])
if want('tower_d'): # three spires on one foot
    clear(); o = block([((-15, 0, 34), (10, 10, 46), r(0, -2, 0)), ((3, 5, 46), (10.5, 11, 58)), ((19, -3, 26), (9, 9, 36), r(0, 4, 0)), ((2, 1, 8), (32, 21, 18)), ((0, 0, 0), (46, 33, 7))], .9); finish('tower_d', weather(o, 95, 47, lay=1.1, flute=.8), 22000, 3200, 100, ['tower'])
if want('mesa_a'): # a long table with an unbroken cap
    clear(); o = block([((0, 0, 24), (95, 48, 34), r(0, 0, 0), 5, .25), ((-50, 6, 20), (55, 46, 32), r(0, 0, 9), 5, .28), ((60, -6, 16), (50, 38, 30), r(0, 0, -12), 5, .28), ((0, 0, -2), (150, 82, 9), r(0, 0, 0), 5, .5)], 1.35); finish('mesa_a', weather(o, 78, 58, lay=1.3, crack=1.1, base=.5), 26000, 3600, 60, ['mesa'])
for q, id in enumerate(('wall_a', 'wall_b', 'wall_c')): # canyon wall sections, 30 m long, 26 m high, face towards -y
    if want(id):
        clear(); R_ = np.random.default_rng(q + 3); P = [((0, 9, 10), (17.5, 9.5, 17), r(0, 0, 0), 5, .25)] + [((R_.uniform(-13, 13), R_.uniform(4, 8), R_.uniform(4, 14)), (R_.uniform(4, 8), R_.uniform(4, 6), R_.uniform(8, 13)), r(0, R_.uniform(-6, 6), R_.uniform(-20, 20)), 5, .32) for _ in range(6)]
        o = block(P, .33); o = weather(o, 34, 70 + q * 9, lay=1.1, base=.6); finish(id, o, 11000, 1500, 27, ['wall'], foot=17)
if want('arch_a'): # natural arch: clear opening 40 m wide, 19 m high
    clear(); P = []
    for k in range(15): t = math.pi * k / 14; P.append(((-math.cos(t) * 29, math.sin(k * 1.7) * 1.5, math.sin(t) * 24 + 1), (9.5 - 2.6 * math.sin(t), 9 - 2.5 * math.sin(t), 8.5 - 2.4 * math.sin(t)), r(0, 90 - math.degrees(t), 0)))
    P += [((-41, 2, 10), (15, 13, 20)), ((43, -1, 7), (17, 14, 15)), ((0, 0, 26), (13, 7, 5))]; o = block(P, .52); finish('arch_a', weather(o, 44, 88, lay=1.0, crack=.7, flute=.6), 18000, 2600, 40, ['arch'], foot=58)
if want('hoodoo_a'):
    clear(); o = block([((0, 0, 5), (2.6, 2.4, 7)), ((0.3, 0, 12), (3.6, 3.3, 2.2)), ((-.3, .2, 9), (2, 2, 3)), ((3.8, 1, 3), (1.9, 1.8, 5)), ((3.9, 1, 7.6), (2.5, 2.4, 1.5)), ((1, 0, 0), (7, 5.5, 1.6))], .2); finish('hoodoo_a', weather(o, 16, 91, lay=2, crack=.6, base=.9), 6000, 800, 14, ['rock'])
K.save(OUT)
