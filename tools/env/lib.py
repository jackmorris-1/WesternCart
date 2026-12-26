"""Shared helpers for the environment kit scripts (run inside Blender). Blender space: x right, y away, z up, metres. Export turns that into the game's x, y up, z = -y."""
import bpy, bmesh, json, os, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

# ---- noise, vectorised over N x 3 arrays ----
def _h(i, j, k, s): n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
def noise(p, s=0):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; u = f * f * (3 - 2 * f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + _h(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c, s) * (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2])
    return o
def fbm(p, o=4, s=0):
    p = np.asarray(p, float); t = 0; a = .5; w = 0
    for q in range(o): t = t + a * noise(p, s + q); w += a; a *= .5; p = p * 2.03 + 7.7
    return t / w
def worley(p, s=0): # distance to nearest and second nearest cell point
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); d1 = np.full(len(p), 9.); d2 = d1.copy(); idv = np.zeros(len(p))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                x, y, z = i[:, 0] + a, i[:, 1] + b, i[:, 2] + c; r = _h(x, y, z, s); d = np.sqrt((x + r - p[:, 0]) ** 2 + (y + _h(x, y, z, s + 11) - p[:, 1]) ** 2 + (z + _h(x, y, z, s + 23) - p[:, 2]) ** 2)
                n = d < d1; d2 = np.where(n, d1, np.minimum(d2, d)); idv = np.where(n, r, idv); d1 = np.where(n, d, d1)
    return d1, d2, idv
def sst(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- meshes ----
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, v, f): m = bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in v], [], [tuple(map(int, q)) for q in f]); m.update(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def active(o):
    for x in list(bpy.context.selected_objects): x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def mod(o, kind, **k): active(o); m = o.modifiers.new('m', kind); [setattr(m, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m'); return o
def join(os_): active(os_[0]); [o.select_set(True) for o in os_]; bpy.ops.object.join(); return bpy.context.view_layer.objects.active
def verts(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
def setv(o, v): o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); o.data.update()
def norms(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3).astype(float)
def lump(loc, size, rot=(0, 0, 0), n=5, sq=.45): # a rounded block: superellipsoid between a ball and a box
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32); o = bpy.context.object; v = verts(o); v = np.sign(v) * np.abs(v) ** sq; v /= np.abs(v).max(0); setv(o, v * np.asarray(size)); o.location = loc; o.rotation_euler = rot; active(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def remesh(o, vox): return mod(o, 'REMESH', mode='VOXEL', voxel_size=vox, use_smooth_shade=True)
def decimate(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: mod(o, 'DECIMATE', ratio=tris / n)
    return o
def dup(o): c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); return c
def bvh(o): dg = bpy.context.evaluated_depsgraph_get(); return BVHTree.FromObject(o, dg)

def occlusion(v, n, tree, reach, rays=40, seed=3, floor=None):
    """0..1 openness at each point: how much of the sky-side half sphere is free."""
    r = np.random.default_rng(seed); d = r.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; out = np.empty(len(v))
    for i in range(len(v)):
        N = n[i]; p = Vector(v[i] + N * reach * .004); s = w = 0.
        for q in d:
            c = q @ N; q = q if c > 0 else -q; c = abs(c) + .15; w += c; h = tree.ray_cast(p, Vector(q), reach)
            if h[0] is None: s += c * (1. if floor is None or p.z + q[2] * reach > floor else .6)
            else: s += c * min(1, h[3] / reach) ** 1.5
        out[i] = s / w
    return out

# ---- export ----
class Pack:
    """Collects assets and writes kit.bin + kit.json. Per near/far version and material: int16 positions (of `size`), int8 normals, uint8 colour, int16 uv (of `uvs`), uint16 indices."""
    def __init__(s): s.b = bytearray(); s.man = {}
    def put(s, a):
        while len(s.b) % 4: s.b += b'\0'
        o = len(s.b); s.b += a.tobytes(); return o
    def add(s, id, lods, foot, solid=None, source='', tags=()):
        """lods: list of lists of dict(mat, v (Blender space), n, c (N or Nx3 0..1), uv or None, f tris)"""
        g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); size = max(np.abs(g(p['v'])).max() for L in lods for p in L) * 1.0001; lo = np.min([g(p['v']).min(0) for p in lods[0]], 0); hi = np.max([g(p['v']).max(0) for p in lods[0]], 0); E = []
        for L in lods:
            Q = []
            for p in L:
                v, n = g(np.asarray(p['v'], float)), g(np.asarray(p['n'], float)); m = len(v); f = np.asarray(p['f']); assert m < 65536, (id, m)
                c = np.asarray(p.get('c', np.ones(m)), float); c = np.repeat(c[:, None], 3, 1) if c.ndim == 1 else c; P = np.zeros((m, 4), np.int16); P[:, :3] = np.round(v / size * 32767); N = np.zeros((m, 4), np.int8); N[:, :3] = np.round(n * 127); K = np.full((m, 4), 255, np.uint8); K[:, :3] = np.round(np.clip(c, 0, 1) * 255)
                e = dict(mat=p['mat'], v=m, i=int(f.size), p=s.put(P), n=s.put(N), c=s.put(K), x=s.put(f.astype(np.uint16).ravel()))
                if p.get('uv') is not None: uv = np.asarray(p['uv'], float); uv = uv - np.floor(uv.min(0)); us = max(1e-3, np.abs(uv).max()) * 1.0001; e['u'] = s.put(np.round(uv / us * 32767).astype(np.int16)); e['us'] = round(float(us), 5)
                Q.append(e)
            E.append(Q)
        s.man[id] = dict(size=round(float(size), 5), box=[[round(float(q), 2) for q in lo], [round(float(q), 2) for q in hi]], foot=round(float(foot), 2), tris=[int(sum(q['i'] for q in Q) // 3) for Q in E], mats=sorted({q['mat'] for Q in E for q in Q}), source=source, tags=list(tags), lods=E)
        print('KIT', id, s.man[id]['tris'], s.man[id]['mats'], s.man[id]['box'], flush=True)
    def save(s, path):
        """Writes PATH.bin and folds its assets into kit.json beside it (the one manifest). An asset this script no longer makes disappears."""
        name, d = os.path.basename(path), os.path.dirname(path); mf = d + '/kit.json'; M = json.load(open(mf)) if os.path.exists(mf) else {}; M = {k: v for k, v in M.items() if v['file'] != name}
        for k, v in s.man.items(): M[k] = dict(file=name, **v)
        open(path + '.bin', 'wb').write(s.b); json.dump(M, open(mf, 'w'), separators=(',', ':')); print('KIT saved', name, len(s.b) // 1024, 'KB', len(s.man), 'assets')
def tris(o): o.data.calc_loop_triangles(); a = np.empty(len(o.data.loop_triangles) * 3, np.int32); o.data.loop_triangles.foreach_get('vertices', a); return a.reshape(-1, 3)
def part(o, mat, c): return dict(mat=mat, v=verts(o), n=norms(o), c=c, f=tris(o))
