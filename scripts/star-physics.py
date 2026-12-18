"""Pack catalogue estimates for offline lookup. No network access at runtime."""
import csv
import hashlib
import struct
import sys
from pathlib import Path
from star_data import ASSETS, bright, tiles

source, gaia_file = map(Path, sys.argv[1:])
dictionary = (source/'stars_hip_sp_0v0_6.cat').read_bytes()
if hashlib.sha256(dictionary).hexdigest() != 'bddfa2e6eaac68a3254b2d2fceaf418fa1d793d7b46a07503e8e2380cb68079f':
    raise ValueError('Unexpected spectral dictionary')
spectra = dictionary.decode().splitlines()
with gaia_file.open() as f:
    gaia = {int(row['source_id']): row for row in csv.DictReader(f)}
if len(gaia) != 165322:
    raise ValueError('Unexpected DR3 query result. Check the row limit and query.')


def estimate(row, field, width):
    try:
        value, lo, hi = [float(row[field+suffix]) for suffix in ('', '_lower', '_upper')]
    except (ValueError, KeyError, TypeError):
        return 0
    return value if 0 < lo <= value <= hi and hi-lo <= width*value else 0


def pack(s, key):
    row = gaia.get(s.gaia, {})
    temperature = estimate(row, 'teff_gspphot', .1)
    distance = estimate(row, 'distance_gspphot', .2)
    # Star1 stores parallax and its uncertainty in different units.
    snr = 2*s.parallax/s.error if s.error else 0
    # GSP-Phot can underestimate distances for poor parallaxes (DR3 §11.3.3).
    # Only use the model with a strong parallax and a consistency check.
    model = 0
    if snr > 20 and .1 <= distance < 6553 and abs(distance*s.parallax*.02/1000-1) < .1:
        model = round(distance*10)
    plx = s.parallax if snr > 10 and not model else 0
    if not 0 <= s.spectrum < len(spectra):
        raise ValueError('Invalid spectrum')
    return key, s.spectrum, round(temperature) if 0 < temperature <= 65535 else 0, plx, model


rows = [pack(s, s.hip or s.gaia) for s in bright(source)]
rows.extend(pack(s, s.gaia) for group in tiles(source) for *_, s in group)
if len(rows) != 129925 or len({r[0] for r in rows}) != len(rows) or any(not r[0] for r in rows):
    raise ValueError('Missing or ambiguous identifier')
with (ASSETS/'sky/physics.bin').open('wb') as out:
    out.write(struct.pack('<4sII', b'FSP1', len(dictionary), len(rows)))
    out.write(dictionary)
    for row in sorted(rows):
        out.write(struct.pack('<QHHHH', *row))
print('Spectra, temperatures, parallaxes, model distances:', [sum(r[i] > 0 for r in rows) for i in range(1, 5)])
