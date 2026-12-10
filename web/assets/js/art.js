import { clamp, rad, screenProject } from './sky.js';
function unit(ra, dec) {
    return [Math.cos(dec * rad) * Math.cos(ra * rad), Math.cos(dec * rad) * Math.sin(ra * rad), Math.sin(dec * rad)];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function curve(stroke) {
    const angular = stroke.startsWith('!');
    const points = stroke.replace(/^!/, '').split(' ').map(p => {
        const [x, y] = p.split(',').map(Number);
        return [x, y];
    });
    if (angular)
        return points;
    const result = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
        const start = result[result.length - 1], control = points[i], end = midpoint(control, points[i + 1]);
        for (const t of [.5, 1]) {
            const u = 1 - t;
            result.push([u * u * start[0] + 2 * u * t * control[0] + t * t * end[0], u * u * start[1] + 2 * u * t * control[1] + t * t * end[1]]);
        }
    }
    result.push(points[points.length - 1]);
    return result;
}
export function registration(anchors) {
    // Interpolate on a common tangent plane so wrapping RA and polar fields
    // use precisely the same registration as equatorial fields.
    const vectors = anchors.map(a => unit(a[3], a[4]));
    const sum = vectors.reduce((a, b) => a.map((v, k) => v + b[k]), [0, 0, 0]);
    const center = sum.map(v => v / Math.hypot(...sum));
    const tangent = vectors.map(v => v.map(k => k / dot(v, center)));
    const [a, b, c] = anchors;
    const bx = b[1] - a[1], by = b[2] - a[2], cx = c[1] - a[1], cy = c[2] - a[2];
    const det = bx * cy - by * cx;
    function ray([x, y]) {
        const u = ((x - a[1]) * cy - (y - a[2]) * cx) / det;
        const v = (bx * (y - a[2]) - by * (x - a[1])) / det;
        return tangent[0].map((p, n) => p + u * (tangent[1][n] - p) + v * (tangent[2][n] - p));
    }
    return { ray, center };
}
export function registerPanel({ anchors, strokes }) {
    const { ray, center } = registration(anchors);
    function register(p) {
        const [i, j, k] = ray(p);
        return [Math.atan2(j, i) / rad, Math.atan2(k, Math.hypot(i, j)) / rad];
    }
    const paths = strokes.map(s => curve(s).map(register));
    const radius = Math.max(...paths.flat().map(p => Math.acos(clamp(dot(center, unit(...p)), -1, 1))));
    return { paths, radius, register, center: [Math.atan2(center[1], center[0]) / rad, Math.asin(center[2]) / rad] };
}
// Anchor translation follows the sky while the local chart retains its own angular scale.
export function chartProjection(center, project, fov, w, h) {
    const origin = project(center);
    if (origin.depth <= 0)
        return null;
    const local = screenProject(center, 0, fov, w, h);
    return (d) => {
        const p = local(d);
        return { x: origin.x + p.x - w / 2, y: origin.y + p.y - h / 2, depth: p.depth };
    };
}
export function artLayer(figures) {
    const panels = figures.flatMap(f => f.panels.map(registerPanel));
    return (ctx, frame, project, view, fov, w, h) => {
        const viewRadius = Math.atan(Math.hypot(w, h) / Math.min(w, h) * Math.tan(fov * rad / 2));
        const forward = unit(view.az, view.alt);
        ctx.save();
        ctx.strokeStyle = '#a5c1ca';
        ctx.globalAlpha = Number(document.documentElement.style.getPropertyValue('--art-opacity'));
        ctx.lineWidth = 1.25;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const panel of panels) {
            const d = frame(...panel.center);
            if (dot(forward, unit(d.az, d.alt)) < Math.cos(Math.min(Math.PI, viewRadius + panel.radius)))
                continue;
            const chart = chartProjection(d, project, fov, w, h);
            if (!chart)
                continue;
            for (const path of panel.paths) {
                let started = false;
                for (const star of path) {
                    const point = chart(frame(...star));
                    if (point.depth < .02) {
                        started = false;
                        continue;
                    }
                    if (started)
                        ctx.lineTo(point.x, point.y);
                    else
                        ctx.moveTo(point.x, point.y);
                    started = true;
                }
            }
        }
        ctx.stroke();
        ctx.restore();
    };
}
