import { rad, wrap } from './sky.js';
// Invert the J2000 to B1875 precession used by localFrame for the Roman table.
const t = -1.25;
const zeta = (2306.2181 * t + .30188 * t * t + .017998 * t * t * t) * rad / 3600;
const z = (2306.2181 * t + 1.09468 * t * t + .018203 * t * t * t) * rad / 3600;
const theta = (2004.3109 * t - .42665 * t * t - .041833 * t * t * t) * rad / 3600;
function j2000(ra, dec) {
    const a = ra * rad - z, d = dec * rad;
    const x = Math.cos(a) * Math.cos(d), y = Math.sin(a) * Math.cos(d);
    const u = x * Math.cos(theta) + Math.sin(d) * Math.sin(theta);
    const v = Math.sin(d) * Math.cos(theta) - x * Math.sin(theta);
    return [(Math.atan2(y, u) - zeta) / rad, Math.atan2(v, Math.hypot(u, y)) / rad];
}
const axes = [j2000(0, 0), j2000(90, 0), j2000(0, 90)];
export async function constellationMap(locale) {
    // Label positions are interior points near the star pattern, in B1875 degrees.
    const names = await (await fetch('constellation-labels.json')).json();
    const labels = Object.entries(names).map(([id, [cn, en, ra, dec]]) => ({
        id, cn, en,
        name: locale.startsWith('zh') ? cn : en, point: j2000(ra, dec)
    }));
    const offsets = new Map();
    const boxes = new Map();
    function drawNames(ctx, frame, project, w, h, occupied, enabled, opacity, centers) {
        boxes.clear();
        if (!enabled && !centers?.size && !offsets.size)
            return;
        const visible = labels.filter(l => enabled || centers?.has(l.id) || offsets.has(l.id)).map(({ id, name, point }) => {
            const p = project(frame(...point));
            return { id, name, ...p, distance: Math.hypot(p.x - w / 2, p.y - h / 2) };
        });
        visible.sort((a, b) => a.distance - b.distance);
        ctx.save();
        ctx.font = '500 14px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e6cf9e';
        ctx.strokeStyle = 'rgba(4,10,19,.85)';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3;
        for (const p of visible) {
            const previous = offsets.get(p.id);
            const width = ctx.measureText(p.name).width;
            let chosen;
            const inside = p.depth > 0 && p.x >= width / 2 + 6 && p.x <= w - width / 2 - 6 && p.y > 0 && p.y < h;
            if (centers?.has(p.id) && p.depth > 0) {
                // Retain the offset while panning so each name follows its pattern.
                chosen = previous ?? [0, -22, 22, -44, 44].find(d => !occupied.some(b => Math.abs(b.y - p.y - d) < 20 && Math.abs(b.x - p.x) < (width + b.width) / 2 + 8)) ?? 0;
                occupied.push({ x: p.x, y: p.y + chosen, width });
            }
            else if (enabled && inside)
                for (const offset of previous === undefined ? [0, 20, -20, 40, -40] : [previous]) {
                    const y = p.y + offset;
                    if (y < 12 || y > h - 12)
                        continue;
                    if (occupied.some(b => Math.abs(b.y - y) < 20 && Math.abs(b.x - p.x) < (width + b.width) / 2 + 8))
                        continue;
                    chosen = offset;
                    occupied.push({ x: p.x, y, width });
                    break;
                }
            const alpha = opacity('label:' + p.id, chosen !== undefined);
            if (chosen === undefined && !alpha) {
                offsets.delete(p.id);
                if (enabled && inside && previous !== undefined)
                    opacity('label:' + p.id, true);
                continue;
            }
            const offset = chosen ?? previous ?? 0;
            offsets.set(p.id, offset);
            if (alpha && p.depth > 0) {
                if (chosen !== undefined)
                    boxes.set(p.id, { x: p.x, y: p.y + offset, width });
                ctx.globalAlpha = alpha;
                ctx.strokeText(p.name, p.x, p.y + offset);
                ctx.fillText(p.name, p.x, p.y + offset);
            }
        }
        ctx.restore();
    }
    const data = await (await fetch('boundaries.json')).json();
    const region = (ra, dec) => data.rows.find(([a, b, d]) => ra >= a && ra < b && dec >= d)?.[3];
    // A straight edge can pass several T-junctions. Split it wherever another
    // edge ends, then look up the two neighbors in the original B1875 frame.
    const junctions = new Map();
    const meridians = new Map();
    for (const [a, b, c, d] of data.edges) {
        const cuts = a === c ? junctions : meridians;
        for (const [x, y] of [[a, b], [c, d]]) {
            const key = a === c ? y : wrap(x);
            if (!cuts.has(key))
                cuts.set(key, new Set());
            cuts.get(key).add(a === c ? x : y);
        }
    }
    const paths = data.edges.flatMap(([a, b, c, d]) => {
        const horizontal = b === d;
        const cuts = horizontal ? junctions.get(b) : meridians.get(wrap(a));
        const lo = horizontal ? a : b, hi = horizontal ? c : d;
        const stops = [lo, ...[...cuts ?? []].filter(v => lo < v && v < hi).sort((x, y) => x - y), hi];
        return stops.slice(1).map((end, i) => {
            const start = stops[i], mid = (start + end) / 2, n = Math.ceil(end - start);
            const side = (delta) => horizontal ? region(mid, b + delta) : region(wrap(a + delta), mid);
            const points = Array.from({ length: n + 1 }, (_, j) => {
                const v = start + (end - start) * j / n;
                return horizontal ? j2000(v, b) : j2000(a, v);
            });
            return { points, left: side(-1e-6), right: side(1e-6) };
        });
    });
    function at(view, basis) {
        const [x, y, z] = basis.map(p => {
            return Math.cos((view.az - p.az) * rad) * Math.cos(view.alt * rad) * Math.cos(p.alt * rad) + Math.sin(view.alt * rad) * Math.sin(p.alt * rad);
        });
        const ra = wrap(Math.atan2(y, x) / rad), dec = Math.atan2(z, Math.hypot(x, y)) / rad;
        return region(ra, dec);
    }
    // Sample concentric rings in screen space, so zoom and projection both
    // affect the search in exactly the same way as the rendered sky.
    function nearby(view, frame, ray, w, h, radius) {
        const basis = axes.map(axis => frame(...axis));
        const ids = new Set();
        const primary = at(view, basis);
        if (primary)
            ids.add(primary);
        if (radius <= 0)
            return ids;
        for (const n of [12, 24]) {
            const counts = new Map();
            for (let i = 0; i < n; i++) {
                const a = 2 * Math.PI * i / n, r = radius * n / 24;
                const id = at(ray(w / 2 + r * Math.cos(a), h / 2 + r * Math.sin(a)), basis);
                if (id && !ids.has(id))
                    counts.set(id, (counts.get(id) ?? 0) + 1);
            }
            for (const [id] of [...counts].sort((a, b) => b[1] - a[1])) {
                ids.add(id);
                if (ids.size === 3)
                    return ids;
            }
        }
        return ids;
    }
    function draw(ctx, frame, project, maxStep, opacity, all, centers) {
        const weights = new Map();
        for (const { id } of labels) {
            const alpha = opacity('boundary:' + id, all || !!centers?.has(id));
            if (alpha)
                weights.set(id, alpha);
        }
        if (!weights.size)
            return;
        const batches = new Map();
        for (const { points, left, right } of paths) {
            // Shared borders belong to both regions, but are stroked only once.
            const alpha = Math.max(weights.get(left) ?? 0, weights.get(right) ?? 0);
            if (!alpha)
                continue;
            if (!batches.has(alpha))
                batches.set(alpha, []);
            batches.get(alpha).push(points);
        }
        ctx.save();
        ctx.strokeStyle = 'rgba(189,164,121,.65)';
        ctx.setLineDash([4, 4]);
        for (const [alpha, batch] of batches) {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            for (const path of batch) {
                let previous;
                for (const point of path) {
                    const p = project(frame(...point));
                    if (previous && previous.depth > 0 && p.depth > 0 && Math.hypot(p.x - previous.x, p.y - previous.y) < maxStep)
                        ctx.lineTo(p.x, p.y);
                    else
                        ctx.moveTo(p.x, p.y);
                    previous = p;
                }
            }
            ctx.stroke();
        }
        ctx.restore();
    }
    return { nearby, draw, drawNames, labels, boxes };
}
