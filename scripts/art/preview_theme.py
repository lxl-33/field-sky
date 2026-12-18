"""Render a theme's landmark-registered plates against the bundled Hipparcos catalog."""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SIZE = 900
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BG = (8, 16, 24)


def vectors(coords):
    ra, dec = np.radians(coords).T
    return np.column_stack((np.cos(ra)*np.cos(dec), np.sin(ra)*np.cos(dec), np.sin(dec)))


def project_mesh(source, plate, matrix, positions):
    """Render the same triangle vertices as loadPlates in a tangent-plane preview."""
    src = np.array([a[1:3] for a in plate['anchors']]) * source.size
    dest = (np.column_stack((src, np.ones(len(src)))) @ matrix)[:, :2]
    for i, (hip, *_) in enumerate(plate['anchors']):
        if hip:
            dest[i] = positions[hip]
    layer = Image.new('RGBA', (SIZE, SIZE))
    for tri in plate['triangles']:
        pts = dest[tri]
        lo = np.floor(pts.min(axis=0)).astype(int)
        size = np.ceil(pts.max(axis=0)).astype(int) - lo + 1
        local = np.column_stack((pts-lo, np.ones(3)))
        inverse = np.linalg.solve(local, src[tri]).T
        assert np.linalg.det(inverse[:, :2]) > 0, (plate['image'], tri)
        tile = source.transform(tuple(size), Image.Transform.AFFINE, inverse.ravel(), Image.Resampling.BICUBIC)
        mask = Image.new('1', tuple(size))
        ImageDraw.Draw(mask).polygon([tuple(p) for p in pts-lo], fill=1)
        layer.paste(tile, tuple(lo), mask)
    return layer


def render(plate, theme, output, stars, lookup, segments):
    ident = plate['id']
    source = Image.open(theme / plate['image']).convert('RGBA')
    frame = plate.get('frame', plate['anchors'])
    pixels = np.array([p[1:3] for p in frame]) * source.size
    anchor_ids = [p[0] for p in frame]
    units = vectors(np.array([lookup[hip][1:3] for hip in anchor_ids]))
    center = units.mean(axis=0)
    center /= np.linalg.norm(center)
    east = np.cross([0, 0, 1], center)
    east /= np.linalg.norm(east)
    basis = np.column_stack((east, np.cross(center, east)))

    def tangent(rays):
        depth = rays @ center
        return (rays @ basis) / depth[:, None], depth

    assert len(set(anchor_ids)) == 3, ident
    plane, _ = tangent(units)
    # Three independently measured landmarks determine the image-to-sky affine map.
    transform = np.linalg.solve(np.column_stack((pixels, np.ones(3))), plane)
    # Orient the preview for legibility, preserving sky angles and angular aspect ratio.
    u, _, v = np.linalg.svd(transform[:2])
    rotation = (u @ v).T
    assert np.linalg.det(rotation) > 0, f"{ident}: mirrored sky"
    oriented = transform @ rotation
    # Frame the visible silhouette, including thin horns and fins.
    alpha = np.asarray(source.getchannel('A').resize((192, 192), Image.Resampling.BOX))
    yy, xx = np.where(alpha > 20)
    outline = np.column_stack(((xx+.5)*source.width/192, (yy+.5)*source.height/192, np.ones(len(xx)))) @ oriented
    lo, hi = outline.min(axis=0), outline.max(axis=0)
    scale = SIZE * .92 / max(hi-lo)
    offset = SIZE/2 - (hi+lo)*scale/2
    matrix = np.eye(3)
    matrix[:, :2] = oriented*scale
    matrix[2, :2] += offset
    hips = sorted(set(sum(segments, [])) | set(anchor_ids))
    coords, _ = tangent(vectors(np.array([lookup[h][1:3] for h in hips])))
    points = dict(zip(hips, coords @ rotation * scale + offset))
    if 'triangles' in plate:
        layer = project_mesh(source, plate, matrix, points)
    else:
        inverse = np.linalg.inv(matrix).T[:2].ravel()
        layer = source.transform((SIZE, SIZE), Image.Transform.AFFINE, inverse, Image.Resampling.BICUBIC)
    sky = Image.new('RGBA', (SIZE, SIZE), BG+(255,))
    all_coords, depth = tangent(vectors(np.array([s[1:3] for s in stars])))
    projected = all_coords @ rotation * scale + offset
    draw = ImageDraw.Draw(sky)
    for s, z, (x, y) in zip(stars, depth, projected):
        if z <= 0 or not(0<=x<SIZE and 0<=y<SIZE) or s[3]>5.7:
            continue
        radius = max(.55, 2.1-.3*s[3])
        light = max(65, int(168-13*s[3]))
        draw.ellipse((x-radius,y-radius,x+radius,y+radius), fill=(light, light+5, light+10))
    layer.putalpha(layer.getchannel('A').point(lambda v: round(.74*v)))
    sky.alpha_composite(layer)
    overlay = Image.new('RGBA', sky.size)
    draw = ImageDraw.Draw(overlay)
    for a, b in segments:
        draw.line([tuple(points[a]), tuple(points[b])], fill=(159,201,220,100), width=1)
    sky.alpha_composite(overlay)
    draw = ImageDraw.Draw(sky)
    for hip, (x,y) in points.items():
        if not(0<=x<SIZE and 0<=y<SIZE):
            continue
        r = max(2, 4.2-.45*lookup[hip][3])
        draw.ellipse((x-r-1,y-r-1,x+r+1,y+r+1), fill=(40,55,66))
        draw.ellipse((x-r,y-r,x+r,y+r), fill=(240,241,222))
    observed = np.array([points[h] for h in anchor_ids])
    registered = (np.column_stack((pixels, np.ones(3))) @ matrix)[:,:2]
    assert np.max(abs(observed-registered)) < .01, ident
    sky.convert('RGB').save(output/(Path(plate['image']).stem+'.jpg'), quality=93)
    return sky


def main():
    theme = Path(sys.argv[1])
    output = Path(sys.argv[2])
    output.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((theme/'theme.json').read_text())
    catalog = json.loads((ROOT/'web/assets/catalog.json').read_text())
    stars = catalog['stars']
    lookup = {int(s[0][4:]):s for s in stars if s[0].startswith('HIP ')}
    plates = manifest['plates']
    sheet = Image.new('RGB', (1320, math.ceil(len(plates)/3)*412), BG)
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype(FONT, 25)
    small = ImageFont.truetype(FONT, 17)
    for i, plate in enumerate(plates):
        start,n = catalog['groups'][plate['id']]
        sky = render(plate, theme, output, stars, lookup, catalog['lines'][start:start+n])
        x, y = i%3*440, i//3*412
        sheet.paste(sky.resize((360,360),Image.Resampling.LANCZOS),(x+40,y))
        draw.text((x+34,y+359),plate['name'],font=font,fill=(225,225,209))
        draw.text((x+134,y+368),plate['latin'],font=small,fill=(141,174,185))
    sheet.save(output/('zodiac.jpg' if len(plates)==12 else 'atlas.jpg'),quality=93)


if __name__ == '__main__':
    main()
