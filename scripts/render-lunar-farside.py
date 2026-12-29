"""Make the site backdrop from the NASA SVS 4720 LROC equirectangular color map.
Usage: python scripts/render-lunar-farside.py lroc_color_2k.jpg public/ps/lunar-farside.webp
Requires Pillow and NumPy. Far-side meridian: 180 E. Light direction is illustrative.
"""
import sys
import numpy as np
from PIL import Image

source, destination = sys.argv[1:3]
tex = np.asarray(Image.open(source).convert("L"), dtype=np.float32) / 255
n = 620
v = (np.arange(n) + .5 - n / 2) / (n / 2 - 3)
x, y = np.meshgrid(v, -v)
r = np.hypot(x, y)
z = np.sqrt(np.maximum(0, 1 - r*r))
long = np.arctan2(x, z) + np.pi
lat = np.arcsin(np.clip(y, -1, 1))
j = ((long + np.pi) / (2 * np.pi) * tex.shape[1]).astype(int) % tex.shape[1]
i = np.clip(((.5-lat/np.pi)*tex.shape[0]).astype(int), 0, tex.shape[0]-1)
sun = np.maximum(0, -.87*x + .30*y + .17*z)
limb = np.maximum(0., .36*y-.94*x)*np.exp(-z*12)
albedo = .35 + .65*tex[i,j]
L = albedo*(.061+.80*sun**.77) + .21*limb
img = np.zeros((n,n,4),dtype=np.uint8)
img[:,:,:3] = (255*np.clip(L[:,:,None]*np.array([.77,.90,1.06]),0,1)).astype(np.uint8)
img[:,:,3] = (255*np.clip((1-r)*n/1.7+.5,0,1)).astype(np.uint8)
Image.fromarray(img).save(destination,quality=85,method=6)

if len(sys.argv)>3:
    albedo_only = (255*np.clip(albedo,0,1)).astype(np.uint8)
    img[:,:,:3] = albedo_only[:,:,None]
    Image.fromarray(img).save(sys.argv[3],quality=86,method=6)
