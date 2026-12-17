import { clamp, rad } from './sky.js';
// Periodic longitude keeps the dust lanes continuous across the galactic centre.
const width = 2048, height = 320;
const wrapDelta = (d) => d - width * Math.round(d / width);
function cloudMap() {
    const map = new Uint8ClampedArray(width * height * 4);
    let seed = 728;
    const noise = Float32Array.from({ length: 65536 }, () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296 - .5;
    });
    function sample(x, y, period) {
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
        const a = i & (period - 1), b = (i + 1) & (period - 1);
        const row = (k) => noise[(a + k * 7919) & 65535] * (1 - u) + noise[(b + k * 7919) & 65535] * u;
        return row(j) * (1 - v) + row(j + 1) * v;
    }
    const bell = (x) => Math.exp(-x * x);
    for (let x = 0; x < width; x++) {
        const l = x / width, core = bell(Math.min(l, 1 - l) * 9);
        const arm = .68 + .32 * Math.cos(l * 2 * Math.PI);
        for (let y = 0; y < height; y++) {
            const b = (y - height / 2) * 360 / width;
            let clouds = 0;
            for (let n = 32; n <= 2048; n *= 2)
                clouds += sample(l * n, y * n / width, n) * (32 / n) ** .32;
            const ridge = b + 3 * sample(l * 16, 12, 16) + clouds * 2;
            const dust = bell((ridge - 1.3 * Math.sin(l * 44 * Math.PI)) / 1.7);
            const veil = bell(b / 14) * (.7 + .3 * clouds);
            const knots = bell(ridge / 6) * (1 - .84 * dust) * clamp(.65 + clouds, .06, 2);
            const gold = core * bell(b / 9) * (1 - .75 * dust) * (.8 + .55 * clouds);
            const i = 4 * (y * width + x);
            map[i] = arm * (30 * veil + 63 * knots) + 95 * gold;
            map[i + 1] = arm * (44 * veil + 65 * knots) + 55 * gold;
            map[i + 2] = arm * (89 * veil + 83 * knots) + 24 * gold;
            map[i + 3] = 255;
        }
    }
    return map;
}
function vector({ az, alt }) {
    return [Math.sin(az * rad) * Math.cos(alt * rad), Math.cos(az * rad) * Math.cos(alt * rad), Math.sin(alt * rad)];
}
export function galacticAxes(frame) {
    // J2000 directions of the galactic centre, l=90°, and north galactic pole.
    return [frame(266.405, -28.9362), frame(318.0044, 48.3296), frame(192.85948, 27.12825)].map(vector);
}
export function galaxyLayer() {
    const map = cloudMap();
    const buffer = document.createElement('canvas');
    const paint = buffer.getContext('2d');
    let pixels;
    return (ctx, frame, ray, w, h, opacity) => {
        if (!opacity || !w || !h)
            return;
        const step = Math.max(1.5, Math.sqrt(w * h / 140000));
        const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
        if (!pixels || cols !== buffer.width || rows !== buffer.height) {
            buffer.width = cols;
            buffer.height = rows;
            pixels = paint.createImageData(cols, rows);
        }
        // Interpolate a small grid in texture space. Only the grid vertices
        // need spherical projection, including when the view crosses l=0.
        const axes = galacticAxes(frame);
        const data = pixels.data;
        const stride = Math.max(1, Math.min(8, Math.floor(Math.min(cols, rows) / 40)));
        const count = Math.ceil(cols / stride) + 1;
        let top = new Float64Array(count * 2), bottom = new Float64Array(count * 2);
        function scan(row, y) {
            for (let i = 0; i < count; i++) {
                const [a, b, c] = vector(ray((i * stride + .5) * w / cols, (y + .5) * h / rows));
                const dot = (axis) => a * axis[0] + b * axis[1] + c * axis[2];
                row[2 * i] = Math.atan2(dot(axes[1]), dot(axes[0])) * width / (2 * Math.PI);
                row[2 * i + 1] = height / 2 + Math.asin(clamp(dot(axes[2]), -1, 1)) * width / (2 * Math.PI);
            }
        }
        scan(top, 0);
        data.fill(0);
        for (let y = 0; y < rows; y++) {
            if (y % stride === 0) {
                if (y) {
                    const swap = top;
                    top = bottom;
                    bottom = swap;
                }
                scan(bottom, y + stride);
            }
            const t = (y % stride) / stride;
            let u = top[0] + wrapDelta(bottom[0] - top[0]) * t;
            let v = top[1] + (bottom[1] - top[1]) * t;
            for (let x = 0, j = 2; x < cols; x += stride, j += 2) {
                const nextU = top[j] + wrapDelta(bottom[j] - top[j]) * t;
                const nextV = top[j + 1] + (bottom[j + 1] - top[j + 1]) * t;
                if (Math.max(v, nextV) >= 0 && Math.min(v, nextV) < height) {
                    const du = wrapDelta(nextU - u) / stride, dv = (nextV - v) / stride;
                    const end = Math.min(stride, cols - x);
                    for (let n = 0; n < end; n++) {
                        const row = Math.round(v + n * dv);
                        if (row < 0 || row >= height)
                            continue;
                        const k = 4 * (row * width + (Math.round(u + n * du) & (width - 1)));
                        const i = 4 * (y * cols + x + n);
                        data[i] = map[k];
                        data[i + 1] = map[k + 1];
                        data[i + 2] = map[k + 2];
                        data[i + 3] = 255;
                    }
                }
                u = nextU;
                v = nextV;
            }
        }
        paint.putImageData(pixels, 0, 0);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = opacity;
        ctx.drawImage(buffer, 0, 0, w, h);
        ctx.restore();
    };
}
