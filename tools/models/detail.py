# Packs fur, hair, cloth and leather surface detail into one strip: R = light/dark, G B = normal x y.
import sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1:3]; N = 512
def layer(alb, nor, con):
    a = np.asarray(Image.open(alb).convert('L').resize((N, N), Image.LANCZOS), float); a = 128 + (a - a.mean()) / (a.std() + 1e-6) * con; n = np.asarray(Image.open(nor).convert('RGB').resize((N, N), Image.LANCZOS)); return np.dstack([np.clip(a, 0, 255).astype('u1'), n[..., 0], n[..., 1]])
L = [layer(f'{D}/horsetex/0.png', f'{D}/horsetex/1.png', 20), layer(f'{D}/horsetex/2.png', f'{D}/horsetex/3.png', 42), layer(f'{D}/linen/rough_linen_diff.jpg', f'{D}/linen/rough_linen_nor_gl.jpg', 26), layer(f'{D}/leather/brown_leather_albedo.jpg', f'{D}/leather/brown_leather_nor_gl.jpg', 34)]
Image.fromarray(np.vstack(L)).save(OUT, quality=88, subsampling=0)
