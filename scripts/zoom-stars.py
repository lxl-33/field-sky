"""Pack 10-degree tiles with one byte of colour per faint star."""
from pathlib import Path
import struct
import sys
from star_data import ASSETS, tiles

groups = tiles(Path(sys.argv[1]))
with (ASSETS / 'sky/faint.bin').open('wb') as out:
    out.write(b'FSZ3')
    for group in groups:
        out.write(struct.pack('<H', len(group)))
        for mag, x, y, s in group:
            colour = 255 if s.colour is None else round((s.colour + .5) * 254 / 4)
            out.write(struct.pack('<HHBBQ', x, y, max(1, round((mag-6000)*255/3000)), colour, s.gaia))
print(sum(map(len, groups)), 'stars in', len(groups), 'tiles')
