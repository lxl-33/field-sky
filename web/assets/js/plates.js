import { registration } from './art.js';
import { rad, screenProject } from './sky.js';
const side = 512;
export async function loadPlates(layer, catalog, manifest) {
    const base = manifest?.slice(0, manifest.lastIndexOf('/') + 1) ?? '';
    const plates = manifest ? (await (await fetch(manifest)).json()).plates : [];
    const stars = new Map(catalog.stars.map(star => [star[0], star]));
    // Keep the original stacking order and only load a texture on first sight.
    function makeImage(url) {
        const image = document.createElement('img');
        image.alt = '';
        image.hidden = true;
        layer.append(image);
        return { image, url, opacity: 0, transform: '', seen: 0 };
    }
    const visible = new Set();
    let generation = 0;
    function show(tile, opacity, transform) {
        const { image } = tile;
        if (!tile.seen) {
            if (!image.hasAttribute('src'))
                image.src = tile.url;
            image.hidden = false;
            visible.add(tile);
        }
        if (tile.opacity !== opacity) {
            image.style.opacity = String(opacity);
            tile.opacity = opacity;
        }
        if (tile.transform !== transform) {
            image.style.transform = transform;
            tile.transform = transform;
        }
        tile.seen = generation;
    }
    const pictures = plates.map(plate => {
        // A fitted frame projects the transparent padding independently of the measured joints.
        const { ray } = registration((plate.frame ?? plate.anchors).map(([hip, x, y]) => {
            const star = stars.get('HIP ' + hip);
            return [hip, x, y, star[1], star[2]];
        }));
        function coordinate(uv) {
            const v = ray(uv);
            return { length: Math.hypot(...v), ra: Math.atan2(v[1], v[0]) / rad, dec: Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad };
        }
        const center = coordinate([.5, .5]);
        const corners = [coordinate([0, 0]), coordinate([1, 0]), coordinate([0, 1])];
        const image = makeImage(base + plate.image);
        return { id: plate.id, center, corners, image };
    });
    return {
        ids: new Set(plates.map(p => p.id)),
        draw(weights, frame, project, view, w, h, fov, equidistant) {
            const hidden = weights.size === 0;
            if (layer.hidden !== hidden)
                layer.hidden = hidden;
            if (hidden)
                return;
            generation++;
            const scale = Math.min(w, h) / (2 * Math.tan(fov * rad / 2));
            for (const { id, center, corners, image } of pictures) {
                const weight = weights.get(id);
                if (!weight)
                    continue;
                const origin = frame(center.ra, center.dec);
                const anchor = project(origin);
                if (anchor.depth <= 0)
                    continue;
                // Project each plate in its own tangent frame. Its corners can straddle
                // the antipode of the camera, where screen coordinates wrap abruptly.
                const local = screenProject(origin, 0, fov, w, h, true);
                const back = local(view);
                const rotation = Math.hypot(back.dx, back.dy) < 1e-9 ? 0 :
                    Math.atan2(-anchor.dy, -anchor.dx) - Math.atan2(back.dy, back.dx);
                const cos = Math.cos(rotation), sin = Math.sin(rotation);
                // Keep ray lengths so homogeneous coordinates vary linearly across the plate.
                const [o, u, v] = corners.map(c => {
                    const direction = frame(c.ra, c.dec);
                    if (equidistant) {
                        const point = local(direction);
                        const x = point.x - w / 2, y = point.y - h / 2;
                        return [anchor.x + cos * x - sin * y, anchor.y + sin * x + cos * y, 1];
                    }
                    const p = project(direction);
                    const depth = p.depth * c.length;
                    return [w / 2 * depth + scale * p.dx * c.length, h / 2 * depth + scale * p.dy * c.length, depth];
                });
                const quad = [o, u, v, u.map((n, i) => n + v[i] - o[i])];
                if (quad.some(p => p[2] <= 0) || quad.every(p => p[0] < 0) || quad.every(p => p[1] < 0)
                    || quad.every(p => p[0] > w * p[2]) || quad.every(p => p[1] > h * p[2]))
                    continue;
                const column = (p) => [(p[0] - o[0]) / side, (p[1] - o[1]) / side, 0, (p[2] - o[2]) / side];
                show(image, weight, 'matrix3d(' + [...column(u), ...column(v), 0, 0, 1, 0, o[0], o[1], 0, o[2]].join(',') + ')');
            }
            // Visit only the images that were on screen, even in a large theme.
            for (const tile of visible)
                if (tile.seen !== generation) {
                    tile.image.hidden = true;
                    tile.seen = 0;
                    visible.delete(tile);
                }
        }
    };
}
