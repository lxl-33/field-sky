import { registration, chartProjection } from './art.js';
import { rad } from './sky.js';
const side = 512;
export async function loadPlates(layer, catalog, manifest) {
    const base = manifest?.slice(0, manifest.lastIndexOf('/') + 1) ?? '';
    const plates = manifest ? (await (await fetch(manifest)).json()).plates : [];
    const stars = new Map(catalog.stars.map(star => [star[0], star]));
    const pictures = plates.map(plate => {
        const { ray, center } = registration(plate.anchors.map(([hip, x, y]) => {
            const star = stars.get('HIP ' + hip);
            return [hip, x, y, star[1], star[2]];
        }));
        const corners = [[0, 0], [1, 0], [0, 1]].map(uv => {
            const v = ray(uv);
            return { ra: Math.atan2(v[1], v[0]) / rad, dec: Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad };
        });
        const image = document.createElement('img');
        image.alt = '';
        image.hidden = true;
        layer.append(image);
        return { corners, image, url: base + plate.image, ra: Math.atan2(center[1], center[0]) / rad, dec: Math.asin(center[2]) / rad };
    });
    return {
        ids: new Set(plates.map(p => p.id)),
        draw(visible, frame, project, w, h, fov) {
            layer.hidden = !visible;
            if (!visible)
                return;
            for (const { corners, image, url, ra, dec } of pictures) {
                const chart = chartProjection(frame(ra, dec), project, fov, w, h);
                if (!chart) {
                    image.hidden = true;
                    continue;
                }
                const [o, u, v] = corners.map(c => chart(frame(c.ra, c.dec)));
                const xs = [o.x, u.x, v.x, u.x + v.x - o.x], ys = [o.y, u.y, v.y, u.y + v.y - o.y];
                image.hidden = Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h;
                if (image.hidden)
                    continue;
                if (!image.hasAttribute('src'))
                    image.src = url;
                image.style.transform = 'matrix(' + [(u.x - o.x) / side, (u.y - o.y) / side,
                    (v.x - o.x) / side, (v.y - o.y) / side, o.x, o.y].join(',') + ')';
            }
        }
    };
}
