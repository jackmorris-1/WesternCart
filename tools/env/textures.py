"""Pack Poly Haven sets into public/assets/env/tex: NAME.jpg = colour, NAME_n.jpg = normal x, normal y, height (contrast-stretched). index.json gains the average colour (linear) and roughness.
Usage: python3 -I textures.py DOWNLOADS public/assets/env/tex [name ...]"""
import sys, os, json, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; idx = json.load(open(out + '/index.json')); names = sys.argv[3:] or [d for d in sorted(os.listdir(src)) if os.path.exists(f'{src}/{d}/col.jpg')]
S = 1024
for n in names:
    im = lambda k, m='RGB': Image.open(f'{src}/{n}/{k}.jpg').convert(m).resize((S, S), Image.LANCZOS)
    col = im('col'); nor = np.asarray(im('nor')).astype(float); h = np.asarray(im('disp', 'L')).astype(float) if os.path.exists(f'{src}/{n}/disp.jpg') else np.full((S, S), 128.)
    lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / max(1, hi - lo), 0, 1) * 255
    if os.path.exists(f'{src}/{n}/ao.jpg'): h *= .55 + .45 * np.asarray(im('ao', 'L')) / 255.
    col.save(f'{out}/{n}.jpg', quality=84); Image.fromarray(np.dstack([nor[..., 0], nor[..., 1], h]).astype(np.uint8)).save(f'{out}/{n}_n.jpg', quality=84, subsampling=0)
    c = np.asarray(col) / 255.; lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); r = np.asarray(im('rough', 'L')).mean() / 255 if os.path.exists(f'{src}/{n}/rough.jpg') else .85
    idx[n] = dict(avg=[round(float(v), 4) for v in lin.reshape(-1, 3).mean(0)], rough=round(float(r), 3)); print(n, idx[n], os.path.getsize(f'{out}/{n}.jpg') // 1024, os.path.getsize(f'{out}/{n}_n.jpg') // 1024)
json.dump(idx, open(out + '/index.json', 'w'))
