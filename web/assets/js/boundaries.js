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
function boundaryPaths(edges, region) {
    // A straight edge can pass several T-junctions. Split it wherever another
    // edge ends, then look up the two neighbors in the original B1875 frame.
    const junctions = new Map();
    const meridians = new Map();
    for (const [a, b, c, d] of edges) {
        const cuts = a === c ? junctions : meridians;
        for (const [x, y] of [[a, b], [c, d]]) {
            const key = a === c ? y : wrap(x);
            if (!cuts.has(key))
                cuts.set(key, new Set());
            cuts.get(key).add(a === c ? x : y);
        }
    }
    return edges.flatMap(([a, b, c, d]) => {
        const horizontal = b === d;
        const cuts = horizontal ? junctions.get(b) : meridians.get(wrap(a));
        const lo = horizontal ? a : b, hi = horizontal ? c : d;
        const stops = [lo, ...[...cuts ?? []].filter(v => lo < v && v < hi).sort((x, y) => x - y), hi];
        return stops.slice(1).map((end, i) => {
            const start = stops[i], mid = (start + end) / 2, n = Math.ceil(end - start);
            const side = (delta) => horizontal ? region(mid, b + delta) : region(wrap(a + delta), mid);
            const points = new Float64Array(3 * (n + 1));
            for (let j = 0; j <= n; j++) {
                const v = start + (end - start) * j / n;
                const ra = (horizontal ? v : a) * rad, dec = (horizontal ? b : v) * rad;
                const r = Math.cos(dec);
                points[3 * j] = r * Math.cos(ra);
                points[3 * j + 1] = r * Math.sin(ra);
                points[3 * j + 2] = Math.sin(dec);
            }
            return { points, left: side(-1e-6), right: side(1e-6) };
        });
    });
}
export async function constellationMap(locale, fontFamily = 'system-ui,sans-serif') {
    // Label positions are interior points near the star pattern, in B1875 degrees.
    const [names, data] = await Promise.all([
        fetch('constellation-labels.json').then(r => r.json()),
        fetch('boundaries.json').then(r => r.json())
    ]);
    const labels = Object.entries(names).map(([id, [cn, en, ra, dec]]) => ({
        id, cn, en,
        name: locale.startsWith('zh') ? cn : en, point: j2000(ra, dec)
    }));
    const widths = new Map();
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
        ctx.font = '500 14px ' + fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e6cf9e';
        ctx.strokeStyle = 'rgba(4,10,19,.85)';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3;
        for (const p of visible) {
            const previous = offsets.get(p.id);
            let width = widths.get(p.id);
            if (width === undefined) {
                width = ctx.measureText(p.name).width;
                widths.set(p.id, width);
            }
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
            if (alpha && p.depth > 0 && (!centers || centers.has(p.id))) {
                if (chosen !== undefined)
                    boxes.set(p.id, { x: p.x, y: p.y + offset, width });
                ctx.globalAlpha = alpha;
                ctx.strokeText(p.name, p.x, p.y + offset);
                ctx.fillText(p.name, p.x, p.y + offset);
            }
        }
        ctx.restore();
    }
    function region(ra, dec) {
        // Roman's rows are ordered by decreasing declination. Start at the
        // first possible match and keep the table's priority for overlaps.
        const rows = data.rows;
        let lo = 0, hi = rows.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (rows[mid][2] > dec)
                lo = mid + 1;
            else
                hi = mid;
        }
        for (let i = lo; i < rows.length; i++) {
            const row = rows[i];
            if (ra >= row[0] && ra < row[1])
                return row[3];
        }
    }
    // Labels and hit tests need the Roman table, but no mesh. Build it only
    // on the first visible stroke, including when enabled via the layer menu.
    let paths;
    const weights = new Map();
    let fading = false;
    function at(view, frame) {
        const basis = axes.map(axis => frame(...axis));
        const [x, y, z] = basis.map(p => {
            return Math.cos((view.az - p.az) * rad) * Math.cos(view.alt * rad) * Math.cos(p.alt * rad) + Math.sin(view.alt * rad) * Math.sin(p.alt * rad);
        });
        const ra = wrap(Math.atan2(y, x) / rad), dec = Math.atan2(z, Math.hypot(x, y)) / rad;
        return region(ra, dec);
    }
    function draw(ctx, frame, project, maxStep, opacity, all, centers) {
        if (!all && !centers?.size && !fading)
            return;
        weights.clear();
        fading = all || !!centers?.size;
        for (const { id } of labels) {
            const alpha = opacity('boundary:' + id, all || !!centers?.has(id));
            if (alpha)
                fading = true;
            if (alpha && (all || !centers || centers.has(id)))
                weights.set(id, alpha);
        }
        if (!weights.size)
            return;
        paths ?? (paths = boundaryPaths(data.edges, region));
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
        // Scalar projectors still accept ordinary J2000 directions.
        const point = project.fromAxes?.(axes.map(axis => frame(...axis))) ??
            ((x, y, z) => project(frame(...j2000(Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad))));
        const stepSquared = maxStep * maxStep;
        ctx.save();
        ctx.strokeStyle = 'rgba(189,164,121,.65)';
        ctx.setLineDash([4, 4]);
        for (const [alpha, batch] of batches) {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            for (const path of batch) {
                let previous;
                for (let j = 0; j < path.length; j += 3) {
                    const p = point(path[j], path[j + 1], path[j + 2]);
                    if (previous && previous.depth > 0 && p.depth > 0 && (p.x - previous.x) ** 2 + (p.y - previous.y) ** 2 < stepSquared)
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
    return { at, draw, drawNames, labels, boxes };
}
