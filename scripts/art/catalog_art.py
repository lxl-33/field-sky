"""Register the original pen drawings with the modern sky culture star anchors."""
from pathlib import Path
import json
import struct
import math

# Explicit registrations for custom drawings and missing modern illustration frames.
frames = {
    'Boo': [(73555, 49, 12), (71795, 34.0634, 78.7143), (67459, 65.2824, 84)],
    'Cnc': [(43103, 89.2, 35.4501), (40526, 15.2, 75.4757), (44066, 20.2238, 32.5243)],
    'UMi': [(11767, 22.5606, 83.0), (79822, 63.4394, 45.5925), (72607, 50.7533, 28.1846)],
    'Pup': [(39757, 10, 14), (31685, 88, 61), (32768, 75, 88)],
    'Vel': [(39953, 87, 52), (52727, 11, 68), (46651, 51, 10)],
    'Ser': [(77450, 83, 9), (76276, 75, 37), (79593, 52, 80)],
}
tail = [(92946, 4, 24), (88670, 17, 58), (84880, 45, 81)]


def make_art(root, culture, unique):
    drawings = {}
    for row in Path(__file__).with_name('figures.txt').read_text().splitlines():
        if not row or row.startswith('#'):
            continue
        name, strokes = row.split(maxsplit=1)
        assert name not in drawings
        drawings[name] = strokes.split(' / ')
    positions = {int(k[4:]): v[1:3] for k, v in unique.items() if k.startswith('HIP ')}
    # Two fainter registration stars are present in the second Hipparcos file.
    faint = (root / 'stars/hip_gaia3/stars_1_0v0_16.cat').read_bytes()
    for offset in range(352, len(faint), 48):
        hip = int.from_bytes(faint[offset+45:offset+48], 'little') >> 5
        if hip in (91589, 17999):
            x, y, z = struct.unpack_from('<iii', faint, offset+8)
            positions[hip] = [round(math.degrees(math.atan2(y, x)) % 360, 5),
                              round(math.degrees(math.atan2(z, math.hypot(x, y))), 5)]

    def panel(anchors, strokes):
        return {'anchors': [[hip, round(x, 4), round(y, 4), *positions[hip]] for hip, x, y in anchors],
                'strokes': strokes}

    figures = []
    for constellation in culture['constellations']:
        name = constellation['id'].split()[-1]
        strokes = drawings.pop(name)
        if name in frames:
            anchors = frames[name]
        else:
            image = constellation['image']
            w, h = image['size']
            anchors = [(a['hip'], 100*a['pos'][0]/w, 100*a['pos'][1]/h) for a in image['anchors']]
        panels = [panel(anchors, strokes[:3] if name == 'Ser' else strokes)]
        if name == 'Ser':
            panels.append(panel(tail, strokes[3:]))
        figures.append({'id': name, 'panels': panels})
    assert len(figures) == 88 and not drawings
    return figures
