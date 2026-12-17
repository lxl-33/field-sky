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
    let centeredLabel;
    let centerOffset;
    function drawNames(ctx, frame, project, w, h, occupied, enabled, opacity, centerId) {
        boxes.clear();
        if (!enabled && !centerId && !centeredLabel && !offsets.size)
            return;
        const visible = (enabled || offsets.size ? labels : []).map(({ id, name, point }) => {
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
        // Keep the chosen offset while the constellation moves across the sky.
        if (centerId && centerId !== centeredLabel?.id) {
            centeredLabel = labels.find(label => label.id === centerId);
            centerOffset = undefined;
        }
        const alpha = opacity('center-name', !!centerId);
        if (centeredLabel && alpha) {
            const { id, name, point } = centeredLabel;
            const p = project(frame(...point));
            const width = ctx.measureText(name).width;
            if (p.depth > 0 && p.x >= -width / 2 && p.x <= w + width / 2 && p.y >= -56 && p.y <= h + 56) {
                centerOffset ?? (centerOffset = [0, -22, 22, -44, 44].find(d => !occupied.some(b => Math.abs(b.y - p.y - d) < 20 && Math.abs(b.x - p.x) < (width + b.width) / 2 + 8)) ?? 0);
                const y = p.y + centerOffset;
                ctx.globalAlpha = alpha;
                ctx.strokeText(name, p.x, y);
                ctx.fillText(name, p.x, y);
                if (centerId && y >= -12 && y <= h + 12)
                    boxes.set(id, { x: p.x, y, width });
            }
        }
        else if (!centerId)
            centeredLabel = undefined;
        for (const p of visible) {
            const previous = offsets.get(p.name);
            const width = ctx.measureText(p.name).width;
            let chosen;
            const inside = p.depth > 0 && p.x >= width / 2 + 6 && p.x <= w - width / 2 - 6 && p.y > 0 && p.y < h;
            if (enabled && inside)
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
            const alpha = opacity('label:' + p.name, chosen !== undefined);
            if (chosen === undefined && !alpha) {
                offsets.delete(p.name);
                if (enabled && inside && previous !== undefined)
                    opacity('label:' + p.name, true);
                continue;
            }
            const offset = chosen ?? previous ?? 0;
            offsets.set(p.name, offset);
            if (alpha && p.depth > 0 && p.id !== centerId) {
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
    const paths = data.edges.map(([a, b, c, d]) => {
        const n = Math.ceil(Math.hypot(c - a, d - b));
        return Array.from({ length: n + 1 }, (_, i) => j2000(a + (c - a) * i / n, b + (d - b) * i / n));
    });
    function at(view, frame) {
        const [x, y, z] = axes.map(axis => {
            const p = frame(...axis);
            return Math.cos((view.az - p.az) * rad) * Math.cos(view.alt * rad) * Math.cos(p.alt * rad) + Math.sin(view.alt * rad) * Math.sin(p.alt * rad);
        });
        const ra = wrap(Math.atan2(y, x) / rad), dec = Math.atan2(z, Math.hypot(x, y)) / rad;
        return data.rows.find(([a, b, d]) => ra >= a && ra < b && dec >= d)?.[3];
    }
    function draw(ctx, frame, project, maxStep) {
        ctx.save();
        ctx.strokeStyle = 'rgba(189,164,121,.65)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (const path of paths) {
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
        ctx.restore();
    }
    return { at, draw, drawNames, labels, boxes };
}
