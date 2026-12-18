"""Pack Stellarium hip_gaia3 levels 1 and 2 into 10-degree J2000 tiles."""
import hashlib
import math
import struct
import sys
from pathlib import Path

source = Path(sys.argv[1])
tiles = [[] for _ in range(36 * 18)]
for name, checksum, start in [
    ('stars_1_0v0_16.cat', '3a7aac6aa540911418ca2c3358e4b489', 352),
    ('stars_2_0v0_17.cat', '23d59734215dcbc539d9bf13eb4ed7f8', 1312),
]:
    data = (source / name).read_bytes()
    if hashlib.md5(data).hexdigest() != checksum:
        raise ValueError('Unexpected catalogue: ' + name)
    for x, y, z, mag in struct.iter_unpack('<8xiii14xh12x', data[start:]):
        if not 6000 < mag <= 9000 or not (x or y or z):
            continue
        ra = math.degrees(math.atan2(y, x)) % 360
        dec = math.degrees(math.atan2(z, math.hypot(x, y))) + 90
        col, row = min(35, int(ra / 10)), min(17, int(dec / 10))
        tiles[row * 36 + col].append((mag, round((ra / 10 - col) * 65535),
                                      round((dec / 10 - row) * 65535)))

output = Path(__file__).resolve().parents[1] / 'web/assets/sky/faint.bin'
with output.open('wb') as out:
    out.write(b'FSZ1')
    for tile in tiles:
        out.write(struct.pack('<H', len(tile)))
        for mag, x, y in sorted(tile):
            out.write(struct.pack('<HHB', x, y, max(1, round((mag - 6000) * 255 / 3000))))
print(sum(map(len, tiles)), 'stars in', len(tiles), 'tiles')
