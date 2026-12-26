# Shared kit for building punk riders in Blender. Game space: x left, y up, z forward. Blender space is the same numbers as (x, -z, y).
import bpy, math, numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
# the skeleton, exactly as public/js/render/horse.js has it
BONES = ['lean','pivot','body','hips','chest','neck1','neck2','head','jaw','mane1','mane2','tail1','tail2','tail3','tail4','tail5']
for s in 'LR': BONES += [b + s for b in ('fu','fk','ff','hu','hs','hk','hf')]
BONES += ['seat','spine','ribs','rhead','scarf','scarf2']
for s in 'LR': BONES += [b + s for b in ('au','al','ah','lu','ll')]
BI = {n: i for i, n in enumerate(BONES)}
g2b = lambda p: Vector((p[0], -p[2], p[1]))
def toG(co): co = np.asarray(co, float); return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
def toB(co): co = np.asarray(co, float); return np.stack([co[:, 0], -co[:, 2], co[:, 1]], 1)
A = lambda *p: np.array(p, float)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t
unit = lambda v: np.asarray(v, float) / max(1e-9, np.linalg.norm(v))
parts = []  # each: v, f, w (n x bones), zone (what the painter treats it as), flow (metres along the form, for hatching), tag
def add(v, f, w, zone, flow=None, tag=0, sheet=1, uv=None, name=''):
    v = np.asarray(v, float); f = np.asarray(tri(f), int); n = len(v)
    if isinstance(w, dict): W = np.zeros((n, len(BONES))); [W.__setitem__((slice(None), BI[k]), q) for k, q in w.items()]; w = W
    w = np.asarray(w, float); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    parts.append(dict(v=v, f=f, w=w, zone=zone, flow=v[:, 1].copy() if flow is None else np.broadcast_to(np.asarray(flow, float), (n,)).copy(), tag=tag, sheet=sheet, uv=uv, name=name or zone)); return parts[-1]
def tri(polys): return [(p[0], p[k], p[k + 1]) for p in polys for k in range(1, len(p) - 1)]
def mesh(name, v_b, faces):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, p)) for p in v_b], [], [tuple(int(i) for i in q) for q in faces]); m.update(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m; return o
def take(o): v = toG([tuple(q.co) for q in o.data.vertices]); f = [tuple(q.vertices) for q in o.data.polygons]; bpy.data.objects.remove(o); return v, f
def bvh(v, f): return BVHTree.FromPolygons([tuple(p) for p in toB(v)], [tuple(int(i) for i in q) for q in f])
def normals(v, f):
    v, f = np.asarray(v, float), np.asarray(tri(f), int); n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def grid(nu, nv, fn, wrap=False, flip=False):
    v = [fn(i / (nu if wrap else nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]; f = []
    for j in range(nv - 1):
        for i in range(nu if wrap else nu - 1):
            a, b, c, d = j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i; f.append((a, d, c, b) if flip else (a, b, c, d))
    return np.array(v, float), f
def tube(path, rad, n=7, squash=1.0, closed=False, up=(0.02, 1, 0.05)):
    P = [Vector(p) for p in path]; v = []; m = len(P); up = Vector(up).normalized(); along = [0]
    for i in range(1, m): along.append(along[-1] + (P[i] - P[i - 1]).length)
    for i, p in enumerate(P):
        t = ((P[(i + 1) % m] - P[i - 1]) if closed else (P[min(m - 1, i + 1)] - P[max(0, i - 1)])).normalized(); s = t.cross(up); s = s.normalized() if s.length > .1 else t.cross(Vector((1, 0, 0))).normalized(); q = s.cross(t); r = rad[i] if hasattr(rad, '__len__') else rad
        for k in range(n): a = k / n * math.tau; v.append(p + s * math.cos(a) * r + q * math.sin(a) * r * squash)
    f = []
    for j in range(m if closed else m - 1):
        for k in range(n): a, b = j * n + k, j * n + (k + 1) % n; J = ((j + 1) % m) * n; f.append((a, J + k, J + (k + 1) % n, b))
    if not closed: f.append(tuple(range(n))); f.append(tuple((m - 1) * n + k for k in reversed(range(n))))
    return np.array([tuple(p) for p in v]), f, np.repeat(along, n)
def frame(n, up=(0, 1, 0)): # three axes with n as the third
    n = unit(n); u = np.cross(up, n); u = unit(u) if np.linalg.norm(u) > .05 else unit(np.cross((1, 0, 0), n)); return np.stack([u, np.cross(n, u), n])
def stud(p, n, r, h, k=5): # a cone, base on the surface
    F = frame(n); a = np.arange(k) / k * math.tau; b = p + (np.cos(a)[:, None] * F[0] + np.sin(a)[:, None] * F[1]) * r - F[2] * r * .3; return np.concatenate([b, [p + F[2] * h]]), [(i, (i + 1) % k, k) for i in range(k)]
def box(size, at, R=None, bevel=.01, seg=1):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(Matrix.Diagonal((size[0], size[2], size[1], 1)))
    if bevel: m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; apply(o)
    v, f = take(o); return (v if R is None else v @ np.asarray(R)) + at, f
def join(items):
    v, f, k = [], [], 0
    for a, b in items: v.append(a); f += [tuple(i + k for i in q) for q in b]; k += len(a)
    return np.concatenate(v), f
def fbm(v, s, seed=0): return np.array([noise.noise(Vector(p) * s + Vector((seed, seed * 1.7, 3))) for p in v])
def render(path, views, colour, res=(900, 760), pick=None):
    sc = bpy.context.scene
    for o in list(sc.objects): bpy.data.objects.remove(o)
    for k, p in enumerate(parts):
        if pick and not pick(p): continue
        o = mesh('p%d' % k, toB(p['v']), p['f']); [setattr(q, 'use_smooth', True) for q in o.data.polygons]; c = colour(p['zone']); o.color = (*c, 1)
    sc.render.engine = 'BLENDER_WORKBENCH'; s = sc.display.shading; s.light = 'STUDIO'; s.color_type = 'OBJECT'; s.show_cavity = True; s.cavity_type = 'BOTH'; s.show_object_outline = True; sc.display.render_aa = '8'; sc.render.film_transparent = False
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = res
    for n, (e, t, L) in enumerate(views): cam.data.lens = L; cam.location = g2b(e); cam.rotation_euler = (g2b(t) - g2b(e)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{path}{n}.png'; bpy.ops.render.render(write_still=True)
