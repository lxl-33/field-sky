"""Fit the illustrated landmarks to the same tangent plane as web/src/art.ts.

Run at the repository root after updating artwork/themes/classical/landmarks.json.
The first point is the primary star. The other points constrain pose and scale.
Three samples define the global transform. A mesh retains the measured joints.
"""
from itertools import combinations
from pathlib import Path
import json

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'web/assets'
ART = ROOT / 'artwork/themes/classical'
MANIFEST = ASSETS / 'themes/classical/theme.json'


def direction(ra, dec):
    a, d = np.radians([ra, dec])
    return np.array([np.cos(a)*np.cos(d), np.sin(a)*np.cos(d), np.sin(d)])


def tangent(axes, points):
    center = axes.mean(axis=0)
    center /= np.linalg.norm(center)
    west = np.cross(center, [0, 0, 1])
    west /= np.linalg.norm(west)
    basis = np.column_stack([west, np.cross(center, west)])
    depths = points @ center
    if min(depths) <= 0:
        raise ValueError('Star behind the reference plane')
    return (points @ basis) / depths[:, None]


def fit(landmarks, catalog):
    ids = [item[0] for item in landmarks]
    assert len(ids) >= 3 and len(set(ids)) == len(ids)
    directions = np.array([catalog[h] for h in ids])
    target = np.array([item[1:3] for item in landmarks]) / 100
    # Favor a long baseline on both axes to avoid unstable interpolation.
    approx = tangent(directions, directions)
    def area(pair):
        return abs(np.linalg.det(approx[list(pair)] - approx[0]))
    chosen = [0, *max(combinations(range(1, len(ids)), 2), key=area)]
    points = tangent(directions[chosen], directions)
    x = points[1:] - points[0]
    y = target[1:] - target[0]
    # A similarity transform preserves proportions even if the artist moved a limb.
    # Use affine correction only for small residual offsets, never mirror the figure.
    u, s, vt = np.linalg.svd(x.T @ y)
    sign = np.linalg.det(u @ vt)
    scale = (s[0] + sign*s[1]) / (x*x).sum()
    rotation = u @ np.diag([1, sign]) @ vt
    similarity = rotation * scale
    regularizer = np.eye(2) * (x*x).sum() * .045
    affine = np.linalg.solve(x.T @ x + regularizer, x.T @ y + regularizer @ similarity)
    # Limit the tilt continuously: rejecting the whole adjustment can move a
    # large landmark (for example a wingtip) far from its star.
    for weight in (1., .8, .6, .4, .2, 0.):
        candidate = similarity + weight * (affine - similarity)
        if np.linalg.det(candidate) > 0 and np.linalg.cond(candidate) <= 1.55:
            affine = candidate
            break
    coords = target[0] + (points - points[0]) @ affine
    assert np.isfinite(coords).all() and np.linalg.det(affine) > 0
    # Return the data used to check every landmark, including non-anchor stars.
    anchors = [[ids[i], *coords[i].round(7).tolist(), landmarks[i][3]] for i in chosen]
    return anchors, coords, np.linalg.norm(coords-target, axis=1)


def main():
    stars = json.loads((ASSETS/'catalog.json').read_text())['stars']
    catalog = {int(s[0][4:]): direction(*s[1:3]) for s in stars if s[0].startswith('HIP ')}
    data = json.loads(MANIFEST.read_text())
    measurements = json.loads((ART/'landmarks.json').read_text())
    plates = {Path(p['image']).stem: p for p in data['plates']}
    assert len(plates) == 89 and len({p['id'] for p in plates.values()}) == 88
    assert measurements.keys() == plates.keys()
    for ident, items in measurements.items():
        anchors, coords, errors = fit(items, catalog)
        assert (MANIFEST.parent / plates[ident]['image']).is_file()
        print(ident,round(100*max(errors),1),*(f'{x:.2f},{y:.2f}' for x,y in coords))
        plate = plates[ident]
        if 'triangles' in plate:
            # Keep vertex order: triangles index the measured points and padding.
            joints = {h: [h, round(x/100, 8), round(y/100, 8), label]
                      for h, x, y, label in items}
            assert joints.keys() == {a[0] for a in plate['anchors'] if a[0]}, ident
            plate['frame'] = anchors
            plate['anchors'] = [joints.get(a[0], a) for a in plate['anchors']]
        else:
            plate['anchors'] = anchors
    MANIFEST.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    main()
