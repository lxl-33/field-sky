import { clamp, rad } from './sky.js';
export function ridge(az) {
    const a = az * rad;
    return 1.8 + .85 * Math.sin(3 * a + .7) + .45 * Math.sin(7 * a) + .28 * Math.sin(13 * a + 1) + .16 * Math.sin(27 * a);
}
export const aboveGround = (d) => d.alt > ridge(d.az);
const mix = (a, b, t) => Math.round(a + (b - a) * t);
const rgb = (a, b, t) => 'rgb(' + a.map((c, i) => mix(c, b[i], t)).join(',') + ')';
export function landscape(view, fov, w, h, equidistant) {
    const focal = equidistant ? Math.min(w, h) / (fov * rad) : Math.min(w, h) / (2 * Math.tan(fov * rad / 2));
    const pitch = view.alt * rad, sin = Math.sin(pitch), cos = Math.cos(pitch);
    const horizon = h / 2 + focal * (equidistant ? pitch : Math.tan(pitch));
    function ray(x, y) {
        const right = (x - w / 2) / focal, up = (h / 2 - y) / focal;
        if (equidistant) {
            const angle = Math.hypot(right, up);
            const factor = angle > 0 ? Math.sin(angle) / angle : 1;
            const depth = Math.cos(angle);
            const forward = depth * cos - up * factor * sin;
            return { az: view.az + Math.atan2(right * factor, forward) / rad,
                alt: Math.asin(clamp(depth * sin + up * factor * cos, -1, 1)) / rad };
        }
        const forward = cos - up * sin;
        return { az: view.az + Math.atan2(right, forward) / rad, alt: Math.atan2(sin + up * cos, Math.hypot(right, forward)) / rad };
    }
    return {
        atmosphere(ctx, sun) {
            const day = clamp((sun.alt + 15) / 25, 0, 1);
            const dusk = clamp(1 - Math.abs(sun.alt + 3) / 13, 0, 1);
            const grad = ctx.createLinearGradient(0, clamp(horizon - 1.5 * focal, -2 * h, 0), 0, clamp(horizon, 1, h * 3));
            grad.addColorStop(0, rgb([2, 5, 9], [29, 76, 124], day));
            grad.addColorStop(1, rgb([9, 16, 21], [139, 181, 202], day));
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
            if (dusk > 0) {
                const y = clamp(horizon, -h, 2 * h);
                const glow = ctx.createLinearGradient(0, 0, w, 0);
                for (let i = 0; i <= 12; i++) {
                    const bearing = ray(w * i / 12, y).az;
                    const weight = Math.max(0, Math.cos((bearing - sun.az) * rad)) ** 3;
                    glow.addColorStop(i / 12, 'rgba(223,126,73,' + dusk * weight * .64 + ')');
                }
                ctx.save();
                // A soft vertically decaying band along the sunward horizon.
                for (let i = 0; i < 40; i++) {
                    ctx.globalAlpha = (1 - i / 40) ** 2;
                    ctx.fillStyle = glow;
                    ctx.fillRect(0, y - (i + 1) * focal / 40, w, focal / 40 + .5);
                }
                ctx.restore();
            }
        },
        ground(ctx, day) {
            const ground = ctx.createLinearGradient(0, clamp(horizon - 50, -h, h - 1), 0, h);
            ground.addColorStop(0, rgb([21, 32, 33], [54, 73, 72], day));
            ground.addColorStop(1, rgb([4, 10, 11], [28, 42, 39], day));
            ctx.fillStyle = ground;
            // A wide view around the zenith can cross the horizon twice in one column.
            if (equidistant) {
                for (let x = 0; x < w; x += 3) {
                    let start = 0;
                    let sky = aboveGround(ray(x, 0));
                    for (let y = 12; y < h + 12; y += 12) {
                        const next = aboveGround(ray(x, Math.min(y, h)));
                        if (next === sky)
                            continue;
                        let low = y - 12, high = Math.min(y, h);
                        for (let i = 0; i < 5; i++) {
                            const mid = (low + high) / 2;
                            if (aboveGround(ray(x, mid)) === sky)
                                low = mid;
                            else
                                high = mid;
                        }
                        if (!sky)
                            ctx.fillRect(x, start, 3, high - start);
                        start = high;
                        sky = next;
                    }
                    if (!sky)
                        ctx.fillRect(x, start, 3, h - start);
                }
                return;
            }
            ctx.beginPath();
            for (let x = 0;; x = Math.min(w, x + 6)) {
                let top = 0, bottom = h;
                for (let i = 0; i < 12; i++) {
                    const y = (top + bottom) / 2;
                    if (aboveGround(ray(x, y)))
                        top = y;
                    else
                        bottom = y;
                }
                if (x === 0)
                    ctx.moveTo(x, bottom);
                else
                    ctx.lineTo(x, bottom);
                if (x === w)
                    break;
            }
            ctx.lineTo(w, h);
            ctx.lineTo(0, h);
            ctx.closePath();
            ctx.fill();
        }
    };
}
