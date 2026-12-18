import { clamp } from './sky.js';
import { starColor } from './star-style.js';
// This is a bounded magnifying lens on the chart. A colour gradient conveys
// the measured tint without inventing a surface, a physical radius or spots.
export function starLens() {
    const discs = [];
    const radius = (id) => (discs.find(d => d.star[0] === id)?.r ?? 0) / Math.max(1, weight);
    let cx = 0, cy = 0, reach = 0, peak = 0, weight = 0;
    function begin(w, h, fov, min, start, fraction) {
        discs.length = 0;
        weight = 0;
        cx = w / 2;
        cy = h / 2;
        reach = Math.min(w, h) * .065;
        const t = start > min ? clamp(Math.log(start / fov) / Math.log(start / min), 0, 1) : 0;
        peak = Math.min(w, h) * fraction * .5 * t * t * (3 - 2 * t);
        return peak > 0;
    }
    function add(star, x, y) {
        const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (reach * reach);
        if (d2 >= 1)
            return;
        const k = (1 - d2) ** 3;
        weight += k;
        discs.push({ star, x, y, r: peak * k });
    }
    function draw(ctx, intensity) {
        if (!discs.length)
            return;
        discs.sort((a, b) => a.r - b.r);
        ctx.save();
        for (const disc of discs) {
            // In dense fields share the available space between nearby stars.
            const { star, x, y } = disc, r = disc.r / Math.max(1, weight);
            if (r <= 1)
                continue;
            const rgb = starColor(star[6], 0, 0, intensity);
            ctx.globalAlpha = clamp((r - 1) / 5, 0, 1);
            const light = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
            const channels = rgb.split(',').map(Number);
            const tint = (k) => 'rgb(' + channels.map(v => Math.round(v * k)).join(',') + ')';
            light.addColorStop(0, tint(1.12));
            light.addColorStop(.32, tint(1));
            light.addColorStop(.53, tint(.9));
            light.addColorStop(.605, tint(.74));
            light.addColorStop(.625, tint(.59));
            light.addColorStop(.63, 'rgba(' + rgb + ',.26)');
            light.addColorStop(.75, 'rgba(' + rgb + ',.09)');
            light.addColorStop(1, 'rgba(' + rgb + ',0)');
            ctx.fillStyle = light;
            ctx.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
        }
        ctx.restore();
    }
    function hit(x, y) {
        for (let i = discs.length - 1; i >= 0; i--) {
            const d = discs[i];
            if (d.r >= 6 && Math.hypot(d.x - x, d.y - y) <= d.r)
                return d.star;
        }
    }
    return { begin, add, draw, hit, radius, get gain() { return clamp(peak / 75, 0, 1); } };
}
