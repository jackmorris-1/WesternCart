"""Fetch the CC0 source files from Poly Haven into an empty folder. Nothing in there is ever run.
Usage: python3 -I fetch.py OUTDIR [id ...]     (no ids = everything in SOURCES)"""
import sys, os, json, urllib.request, hashlib, concurrent.futures as cf
TEX = ['sandstone_cracks', 'worn_rock_natural_01', 'excavated_soil_wall', 'rock_boulder_cracked', 'quarry_wall_02', 'aerial_sand', 'dense_sand', 'cracked_red_ground', 'rocks_ground_02',
       'gravel_ground_01', 'snow_field_aerial', 'metal_plate_02', 'rusty_metal_05', 'rusty_metal_sheet', 'muddy_tracks', 'rough_linen', 'grass_path_2']
MODEL = ['namaqualand_cliff_01', 'namaqualand_cliff_02', 'mountainside', 'coastal_cliff_02', 'coastal_cliff_04', 'rock_face_01', 'rock_face_02', 'namaqualand_boulder_02', 'namaqualand_boulder_03', 'namaqualand_boulder_05',
         'rock_07', 'rock_09', 'sand_rocks_small_01', 'dead_tree_trunk_02', 'tree_small_02', 'island_tree_01', 'island_tree_02']
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch'}), timeout=120).read()
def save(f, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path): return 0
    b = get(f['url']); assert f['url'].startswith('https://dl.polyhaven.org/'), f['url']; assert hashlib.md5(b).hexdigest() == f['md5'], path; open(path, 'wb').write(b); return len(b)
def one(out, a):
    j = json.loads(get('https://api.polyhaven.com/files/' + a)); n = 0
    if a in MODEL:
        g = j['gltf']['1k']['gltf']; n += save(g, f'{out}/{a}/{a}.gltf')
        for k, f in g['include'].items():
            p = os.path.normpath(k); assert not p.startswith('..') and not os.path.isabs(p); n += save(f, f'{out}/{a}/{p}')
    else:
        for want, name in (('Diffuse', 'col'), ('nor_gl', 'nor'), ('Displacement', 'disp'), ('Rough', 'rough'), ('AO', 'ao')):
            m = j.get(want) or j.get(want.lower()); 
            if m: n += save(m['1k']['jpg'], f'{out}/{a}/{name}.jpg')
            elif want == 'Diffuse': print(a, 'keys', list(j))
    return a, n
if __name__ == '__main__':
    out = sys.argv[1]; ids = sys.argv[2:] or TEX + MODEL
    with cf.ThreadPoolExecutor(6) as ex:
        for f in [ex.submit(one, out, a) for a in ids]:
            try: print(*f.result())
            except Exception as e: print('FAILED', e)
