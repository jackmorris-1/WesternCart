# The raw horse and human, fitted to the game's skeleton. Slow, so the answer is kept and reused by every rider.
# Horse: "Bay Horse" by vinish.dev, CC BY 4.0. Human: Blender Studio Human Base Meshes, CC0.
import pickle, os
from kit import *
SRC = {'Root':'body','Hips':'hips','Spine':'body','Chest':'chest','Neck1':'neck1','Neck2':'neck1','Neck3':'neck2','Head':'head','Jaw':'jaw','Ear_L':'head','Ear_R':'head','Tail1':'tail1','Tail2':'tail2','Tail3':'tail3','Tail4':'tail4','Tail5':'tail5'}
for s in 'LR': SRC.update({f'Front_Upper_{s}':'fu'+s, f'Front_Lower_{s}':'fu'+s, f'Front_Cannon_{s}':'fk'+s, f'Front_Hoof_{s}':'ff'+s, f'Hind_Upper_{s}':'hu'+s, f'Hind_Lower_{s}':'hs'+s, f'Hind_Cannon_{s}':'hk'+s, f'Hind_Hoof_{s}':'hf'+s})
def seg(a, b, c, d, k=None): # carry the line a-b onto c-d, stretching along it
    a, b, c, d = [Vector(q) for q in (a, b, c, d)]; R = np.array((b - a).rotation_difference(d - c).to_matrix()); u = np.array((d - c).normalized()); s = (d - c).length / (b - a).length if k is None else k
    return (np.eye(3) + (s - 1) * np.outer(u, u)) @ R, np.array(a), np.array(c)
def move(a, c, sc=(1, 1, 1)): return np.diag(sc).astype(float), np.array(a, float), np.array(c, float)
def horse(path, keep=.42):
    bpy.ops.import_scene.gltf(filepath=path); arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); arm.data.pose_position = 'REST'; o = bpy.data.objects['Bay_Horse_Body']; o.modifiers.clear(); bpy.context.view_layer.update()
    names = [g.name for g in o.vertex_groups]; out = {}
    X = {b: (np.eye(3), np.zeros(3), np.zeros(3)) for b in names}
    X['Neck1'] = move((0, 1.34, .54), (0, 1.38, .60), (1.1, 1, 1)); X['Neck2'] = move((0, 1.58, .76), (0, 1.63, .83), (1.1, 1, 1)); X['Neck3'] = move((0, 1.84, .94), (0, 1.89, 1.0), (1.12, 1.03, 1.03)); H = move((0, 2.05, 1.14), (0, 2.10, 1.19), (1.2, 1.12, 1.12)); X['Head'] = X['Jaw'] = H; X['Ear_L'] = X['Ear_R'] = move((0, 2.05, 1.14), (0, 2.09, 1.19), (1.25, 1.35, 1.15))
    for s, x in (('L', 1), ('R', -1)):
        X[f'Front_Upper_{s}'] = move((.15*x, 1.15, .59), (.165*x, 1.17, .65), (1.06, 1, 1)); X[f'Front_Lower_{s}'] = seg((.176*x, .963, .383), (.163*x, .538, .416), (.185*x, .985, .47), (.18*x, .61, .55)); X[f'Front_Cannon_{s}'] = seg((.163*x, .538, .416), (.163*x, .193, .407), (.18*x, .61, .55), (.18*x, .17, .54)); X[f'Front_Hoof_{s}'] = move((.163*x, .193, .407), (.18*x, .17, .54), (1.32, .88, 1.24))
        X[f'Hind_Upper_{s}'] = seg((.157*x, 1.286, -.554), (.202*x, 1.018, -.334), (.17*x, 1.286, -.59), (.21*x, .97, -.41)); X[f'Hind_Lower_{s}'] = seg((.202*x, 1.018, -.334), (.171*x, .655, -.758), (.21*x, .97, -.41), (.19*x, .57, -.86)); X[f'Hind_Cannon_{s}'] = seg((.171*x, .655, -.758), (.171*x, .206, -.717), (.19*x, .57, -.86), (.19*x, .17, -.80)); X[f'Hind_Hoof_{s}'] = move((.171*x, .206, -.717), (.19*x, .17, -.80), (1.32, .83, 1.24))
    me = o.data; mats = [m.name.split('.')[0] for m in me.materials]; mw = np.array(o.matrix_world); V = np.zeros((len(me.vertices), 3)); me.vertices.foreach_get('co', V.ravel()) if False else None
    V = toG(np.array([tuple(o.matrix_world @ q.co) for q in me.vertices])); G = np.zeros((len(V), len(names)))
    for i, q in enumerate(me.vertices):
        for g in q.groups: G[i, g.group] = g.weight
    G /= np.maximum(G.sum(1, keepdims=True), 1e-9); P = np.zeros_like(V)
    for k, n in enumerate(names):
        if G[:, k].max() <= 0: continue
        M, a, c = X[n]; P += G[:, k:k+1] * ((V - a) @ M.T + c)
    # a dipped back that sits the rider low, a deep chest and a tucked waist
    d = .115 * sst(1.25, 1.62, P[:, 1]) * sst(-1.0, -.45, P[:, 2]) * (1 - sst(.25, .62, P[:, 2])); P[:, 1] -= d
    belly = sst(1.2, .9, P[:, 1]) * sst(.72, .8, P[:, 1]); mid = np.exp(-((P[:, 2] - .35) / .3) ** 2); tuck = np.exp(-((P[:, 2] + .35) / .25) ** 2); torso = (G[:, [k for k, n in enumerate(names) if n in ('Root', 'Hips', 'Spine', 'Chest')]].sum(1)) ** 2; P[:, 1] += torso * belly * (.05 * tuck - .035 * mid)
    W = np.zeros((len(V), len(BONES)))
    for k, n in enumerate(names):
        if n.startswith('Front_Upper'): W[:, BI['chest']] += .4 * G[:, k]; W[:, BI['fu' + n[-1]]] += .6 * G[:, k]
        elif n == 'Neck2': W[:, BI['neck1']] += .6 * G[:, k]; W[:, BI['neck2']] += .4 * G[:, k]
        elif n in SRC: W[:, BI[SRC[n]]] += G[:, k]
    F = [tuple(p.vertices) for p in me.polygons]; M = np.array([p.material_index for p in me.polygons])
    for want, name, ratio in ((('Coat',), 'coat', keep * .3), (('Hoof', 'Hoof_Light', 'Sole'), 'hoof', .35), (('Eye_Brown',), 'eye', .4)):
        ids = [k for k, m in enumerate(mats) if m in want]; fs = [F[i] for i in np.nonzero(np.isin(M, ids))[0]]; used = sorted({i for f in fs for i in f}); mp = {a: b for b, a in enumerate(used)}; b = mesh(name, toB(P[used]), [tuple(mp[i] for i in f) for f in fs]); q = b.modifiers.new('w', 'WELD'); q.merge_threshold = 1e-4; q = b.modifiers.new('d', 'DECIMATE'); q.ratio = ratio; apply(b); v, f = take(b)
        T = __import__('mathutils').kdtree.KDTree(len(used)); [T.insert(Vector(P[j]), i) for i, j in enumerate(used)]; T.balance(); w = np.array([W[used[T.find(Vector(p))[1]]] for p in v]); out[name] = (v, tri(f), w)
    for q in list(bpy.context.scene.objects): bpy.data.objects.remove(q)
    return out
def human(path, name):
    with bpy.data.libraries.load(path, link=False) as (a, b): b.objects = [n for n in a.objects if n == name]
    o = b.objects[0]; bpy.context.scene.collection.objects.link(o); o.modifiers.clear(); bpy.context.view_layer.update(); v = toG(np.array([tuple(o.matrix_world @ q.co) for q in o.data.vertices])); v[:, 0] -= (v[:, 0].min() + v[:, 0].max()) / 2; f = [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o); return v, f
