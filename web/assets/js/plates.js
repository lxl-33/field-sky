import { registration } from './art.js';
import { rad } from './sky.js';
const side = 512;
export async function loadPlates(layer, catalog) {
    const base = 'themes/classical/';
    const { plates } = await (await fetch(base + 'theme.json')).json();
    const stars = new Map(catalog.stars.map(star => [star[0], star]));
    const pictures = plates.map(plate => {
        const { ray } = registration(plate.anchors.map(([hip, x, y]) => {
            const star = stars.get('HIP ' + hip);
            return [hip, x, y, star[1], star[2]];
        }));
        const corners = [[0, 0], [1, 0], [0, 1]].map(uv => {
            const v = ray(uv);
            return { ra: Math.atan2(v[1], v[0]) / rad, dec: Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad, length: Math.hypot(...v) };
        });
        const image = document.createElement('img');
        image.alt = '';
        image.hidden = true;
        layer.append(image);
        return { corners, image, url: base + plate.image };
    });
    return {
        ids: new Set(plates.map(p => p.id)),
        draw(visible, frame, project, w, h, fov) {
            layer.hidden = !visible;
            if (!visible)
                return;
            const focal = Math.min(w, h) / (2 * Math.tan(fov * rad / 2));
            for (const { corners, image, url } of pictures) {
                // Homogeneous coordinates keep the entire registered tangent plane in
                // perspective, including its portions that cross the camera plane.
                const [o, u, v] = corners.map(c => {
                    const p = project(frame(c.ra, c.dec));
                    return [(w / 2 * p.depth + focal * p.dx) * c.length, (h / 2 * p.depth + focal * p.dy) * c.length, p.depth * c.length];
                });
                const fourth = u.map((n, i) => n + v[i] - o[i]);
                const outside = [o, u, v, fourth];
                image.hidden = outside.every(p => p[2] <= 0) || outside.every(p => p[0] < 0) || outside.every(p => p[0] > w * p[2]) ||
                    outside.every(p => p[1] < 0) || outside.every(p => p[1] > h * p[2]);
                if (image.hidden)
                    continue;
                if (!image.hasAttribute('src'))
                    image.src = url;
                const x = u.map((n, i) => (n - o[i]) / side);
                const y = v.map((n, i) => (n - o[i]) / side);
                image.style.transform = 'matrix3d(' + [x[0], x[1], 0, x[2], y[0], y[1], 0, y[2], 0, 0, 1, 0, o[0], o[1], 0, o[2]].join(',') + ')';
            }
        }
    };
}
