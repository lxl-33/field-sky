"""Generate just the Chinese name overlay, separately licensed CC BY-SA 4.0."""
from pathlib import Path
import hashlib
import json
import sys
from star_data import ASSETS, bright, tiles

source = Path(sys.argv[1])
data = Path(sys.argv[2]).read_bytes()
if hashlib.sha256(data).hexdigest() != 'f81e5d65a5b1c2e48d93fe30e2c4d0d1507352a0cd50ca6cbd209b65008b2674':
    raise ValueError('Review the updated Chinese culture before replacing the name index')
names = json.loads(data)['common_names']
stars = bright(source)
dim = [r[-1] for group in tiles(source) for r in group]
# A traditional name identifies a system. Do not duplicate it on every component.
primary = {}
for s in sorted(stars + dim, key=lambda s: s.mag):
    if s.hip:
        primary.setdefault(s.hip, s)


def aliases(s):
    keys = [f'Gaia DR3 {s.gaia}']
    if primary.get(s.hip) == s:
        keys.insert(0, s.key)
    return list(dict.fromkeys(a['native'] for k in keys for a in names.get(k, []) if a.get('native')))


overlay = {s.key: labels for s in stars if (labels := aliases(s))}
faint = []
for i, s in enumerate(dim):
    labels = aliases(s)
    if not labels:
        continue
    if s.hip:
        labels.append(s.key)
    faint.append([f'Gaia {s.gaia}', round(s.ra, 5), round(s.dec, 5), s.mag/1000,
                  labels[0], '', s.colour, labels[1:], i])
output = dict(bright=overlay, faint=faint)
(ASSETS/'sky/chinese.json').write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')))
print(len(overlay), 'bright,', len(faint), 'faint')
