#!/usr/bin/env python3
"""sheet.py DIR OUT_PREFIX: contact sheets, 8 thumbnails each (4x2), labelled."""
import sys, glob, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
for w in ('390', '1440'):
    fs = sorted(f for f in glob.glob(f'{d}/*-{w}-*.png'))
    for i in range(0, len(fs), 8):
        grp = fs[i:i+8]; tw = 360 if w == '390' else 480
        th = int(tw * 900 / int(w))
        cols = 4; rows = (len(grp)+3)//4
        im = Image.new('RGB', (cols*(tw+8)+8, rows*(th+28)+8), (128,128,128)); dr = ImageDraw.Draw(im)
        for j, f in enumerate(grp):
            t = Image.open(f).convert('RGB').resize((tw, th)); x = 8+(j%4)*(tw+8); y = 8+(j//4)*(th+28)
            dr.text((x, y+2), os.path.basename(f), fill=(255,255,255)); im.paste(t, (x, y+16))
        im.save(f'{out}-{w}-{i//8+1}.png')
