import { registration } from './art.js';
import { rad } from './sky.js';
const side = 512;
export async function loadPlates(layer, catalog, manifest) {
    const base = manifest?.slice(0, manifest.lastIndexOf('/') + 1) ?? '';
    const plates = manifest ? (await (await fetch(manifest)).json()).plates : [];
    const stars = new Map(catalog.stars.map(star => [star[0], star]));
    const pictures = plates.map(plate => {
        const { ray } = registration(plate.anchors.map(([hip, x, y]) => {
            const star = stars.get('HIP ' + hip);
            return [hip, x, y, star[1], star[2]];
        }));
        const corners = [[0, 0], [1, 0], [0, 1]].map(uv => {
            const v = ray(uv);
            return { length: Math.hypot(...v), ra: Math.atan2(v[1], v[0]) / rad, dec: Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad };
        });
        const image = document.createElement('img');
        image.alt = '';
        image.hidden = true;
        layer.append(image);
        return { corners, image, url: base + plate.image };
    });
    return {
        ids: new Set(plates.map(p => p.id)),
        draw(visible, frame, project, w, h, fov, flat) {
            layer.hidden = !visible;
            if (!visible)
                return;
            for (const { corners, image, url } of pictures) {
                const scale = Math.min(w, h) / (2 * Math.tan(fov * rad / 2));
                // Keep ray lengths so homogeneous coordinates vary linearly across the plate.
                const [o, u, v] = corners.map(c => {
                    const p = project(frame(c.ra, c.dec));
                    if (flat)
                        return [p.x, p.y, 1];
                    const depth = p.depth * c.length;
                    return [w / 2 * depth + scale * p.dx * c.length, h / 2 * depth + scale * p.dy * c.length, depth];
                });
                if (flat) {
                    const period = 360 * Math.min(w, h) / fov;
                    for (const corner of [u, v])
                        corner[0] -= period * Math.round((corner[0] - o[0]) / period);
                }
                const quad = [o, u, v, u.map((n, i) => n + v[i] - o[i])];
                image.hidden = quad.every(p => p[2] <= 0) || quad.every(p => p[0] < 0) || quad.every(p => p[1] < 0)
                    || quad.every(p => p[0] > w * p[2]) || quad.every(p => p[1] > h * p[2]);
                if (image.hidden)
                    continue;
                if (!image.hasAttribute('src'))
                    image.src = url;
                const column = (p) => [(p[0] - o[0]) / side, (p[1] - o[1]) / side, 0, (p[2] - o[2]) / side];
                image.style.transform = 'matrix3d(' + [...column(u), ...column(v), 0, 0, 1, 0, o[0], o[1], 0, o[2]].join(',') + ')';
            }
        }
    };
}
