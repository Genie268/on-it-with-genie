"""python3 tools/screens/compare.py BEFORE AFTER: lists which screens look different between two folders of pictures."""
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1:3]
for n in sorted(os.listdir(b)):
    if not n.endswith(".png"): continue
    if not os.path.exists(f"{a}/{n}"): print("NEW      ", n); continue
    x, y = Image.open(f"{a}/{n}").convert("RGB"), Image.open(f"{b}/{n}").convert("RGB")
    if x.size != y.size: print("CHANGED  ", n, "size"); continue
    d = ImageChops.difference(x, y).convert("L").point(lambda v: 255 if v > 24 else 0); p = d.histogram()[255] * 100 / (d.width * d.height)
    print("same     " if p < .05 else "CHANGED  ", n, "" if p < .05 else f"{p:.1f}% at {d.getbbox()}")
