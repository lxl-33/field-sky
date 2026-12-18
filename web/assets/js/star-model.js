import { clamp } from './sky.js';
import { starColor } from './star-style.js';
export const isStellar = (id) => /^(HIP|Gaia|FS) /.test(id);
// A periodic 3D field follows the rotating sphere without a longitude seam.
function field(id) {
    let seed = 173;
    for (const ch of id)
        seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    const grid = new Float32Array(64 ** 3);
    for (let i = 0; i < grid.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        grid[i] = seed / 2147483648 - 1;
    }
    return (x, y, z) => {
        const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
        x -= a;
        y -= b;
        z -= c;
        x *= x * (3 - 2 * x);
        y *= y * (3 - 2 * y);
        z *= z * (3 - 2 * z);
        const i = a & 63, j = b & 63, k = c & 63;
        const dx = ((a + 1) & 63) - i, dy = (((b + 1) & 63) - j) * 64, dz = (((c + 1) & 63) - k) * 4096;
        const p = i + j * 64 + k * 4096, q = p + dy, r = p + dz, s = r + dy;
        return ((grid[p] * (1 - x) + grid[p + dx] * x) * (1 - y) + (grid[q] * (1 - x) + grid[q + dx] * x) * y) * (1 - z)
            + ((grid[r] * (1 - x) + grid[r + dx] * x) * (1 - y) + (grid[s] * (1 - x) + grid[s + dx] * x) * y) * z;
    };
}
function surface(star, intensity) {
    const noise = field(star[0]);
    const [r, g, blue] = starColor(star[6], 0, 0, intensity).split(',').map(Number);
    let yaw = 0, pitch = 0, stops = 0;
    // At microscopic scales keep the extra motion in local texture coordinates.
    // A bounded set of neighbouring octaves suffices even after many pinches.
    const offsets = new Map();
    function turn(x, y) {
        const scale = 2 ** -stops;
        if (stops < 16) {
            yaw -= x * scale;
            pitch = clamp(pitch - y * scale, -Math.PI / 2, Math.PI / 2);
            return;
        }
        const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
        const level = Math.floor(stops);
        for (let i = level - 12; i <= level + 18; i++) {
            const v = offsets.get(i) ?? [0, 0, 0], step = 2 ** (i - stops);
            v[0] = (v[0] - step * (a * x - b * d * y)) % 64;
            v[1] = (v[1] - step * c * y) % 64;
            v[2] = (v[2] + step * (b * x + a * d * y)) % 64;
            offsets.set(i, v);
        }
    }
    function paint(image, diameter, sprite = false) {
        const { width: w, height: h, data } = image;
        const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
        const level = Math.max(0, Math.floor(stops)), fraction = stops - level;
        const inv = 2 ** -level, unit = 2 ** (1 - fraction) / diameter;
        // Compute local displacements separately from the centre. Zoom never
        // multiplies screen coordinates by an unbounded absolute magnification.
        const samples = Array.from({ length: 8 }, (_, k) => {
            const i = level + k + 2, v = offsets.get(i) ?? [0, 0, 0];
            const base = i < 32 ? 2 ** i : 2 ** 16;
            const u = (b * c * base + i * 17.3 + v[0]) % 64, t = (d * base + i * 5.7 + v[1]) % 64, s = (a * c * base + i * 11.1 + v[2]) % 64;
            const scale = 2 ** (k + 2);
            return (x, y, z) => noise(u + x * scale, t + y * scale, s + z * scale);
        });
        for (const key of offsets.keys())
            if (Math.abs(key - level) > 32)
                offsets.delete(key);
        for (let j = 0, p = 0; j < h; j++)
            for (let i = 0; i < w; i++, p += 4) {
                const x = (i + .5 - w / 2) * unit, y = (h / 2 - j - .5) * unit, rr = (x * x + y * y) * inv * inv;
                let light = 0, heat = 0;
                if (rr <= 1) {
                    // Orthographic ray/sphere intersection. mu is the cosine of
                    // the angle to the local normal and controls limb darkening.
                    const mu = Math.sqrt(1 - rr);
                    const dz = -(x * x + y * y) * inv / (1 + mu);
                    const v = y * c + dz * d, w0 = dz * c - y * d, u = x * a + w0 * b, z = w0 * a - x * b;
                    const n0 = samples[0](u, v, z), n1 = samples[1](u, v, z), n2 = samples[2](u, v, z);
                    const n3 = samples[3](u, v, z), n4 = samples[4](u, v, z), n5 = samples[5](u, v, z);
                    const n6 = samples[6](u, v, z), n7 = samples[7](u, v, z);
                    const large = n0 + (n1 - n0) * fraction + .55 * (n1 + (n2 - n1) * fraction);
                    const eddy = n2 + (n3 - n2) * fraction + .6 * (n3 + (n4 - n3) * fraction);
                    const small = n4 + (n5 - n4) * fraction + .65 * (n5 + (n6 - n5) * fraction) + .4 * (n6 + (n7 - n6) * fraction);
                    const lanes = Math.exp(-14 * (eddy + .42 * small) ** 2);
                    const spot = clamp((-large - .71 - .21 * eddy - .08 * small) * 3, 0, 1);
                    light = (.41 + .59 * mu ** .65) * (1.04 + .15 * large + .13 * eddy + .17 * small - .22 * lanes - .56 * spot);
                    heat = clamp((light - .96) * 1.8, 0, .48);
                }
                else if (rr < 4) {
                    const dist = Math.sqrt(rr) - 1;
                    const nx = x * inv / (dist + 1), ny = y * inv / (dist + 1);
                    const rays = noise(nx * 80, ny * 80, 1) * .4 + noise(nx * 18, ny * 18, 3) * .6;
                    light = .16 * Math.exp(-dist * 5) + (.46 + .21 * rays) * Math.exp(-dist * (45 - 27 * rays));
                }
                data[p] = 4 + light * (r + (255 - r) * heat);
                data[p + 1] = 7 + light * (g + (255 - g) * heat);
                data[p + 2] = 14 + light * (blue + (255 - blue) * heat);
                data[p + 3] = sprite && rr > 1 ? Math.min(255, light * 400) : 255;
            }
    }
    return { turn, paint, zoom: (change) => { stops = Math.max(-1, stops + change); },
        reset() { yaw = pitch = stops = 0; offsets.clear(); }, get stops() { return stops; } };
}
const fittedDiameter = (w, h) => Math.min(w * .88, h * .5);
export function starModel(zh, returnToSky) {
    const dialog = document.createElement('dialog');
    dialog.id = 'star-model';
    dialog.setAttribute('aria-labelledby', 'model-name');
    function add(parent, tag, text = '', cls = '') {
        const node = document.createElement(tag);
        node.className = cls;
        node.textContent = text;
        parent.append(node);
        return node;
    }
    const canvas = add(dialog, 'canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const header = add(dialog, 'header');
    const caption = add(header, 'div');
    add(caption, 'small', zh ? '3D  ·  恒星模拟' : '3D  ·  STELLAR MODEL');
    const name = add(caption, 'h2');
    name.id = 'model-name';
    const meta = add(caption, 'span');
    const close = add(header, 'button', '×', 'dismiss');
    close.setAttribute('aria-label', zh ? '返回星图' : 'Back to sky');
    const footer = add(dialog, 'footer');
    const controls = add(footer, 'div');
    const reduce = add(controls, 'button', '−');
    const reset = add(controls, 'button', zh ? '复位' : 'Reset');
    const increase = add(controls, 'button', '+');
    reduce.setAttribute('aria-label', zh ? '缩小' : 'Zoom out');
    increase.setAttribute('aria-label', zh ? '放大' : 'Zoom in');
    add(footer, 'span', zh ? '拖动旋转 · 双指缩放' : 'Drag to rotate · Pinch to zoom');
    add(footer, 'small', zh ? '球面纹理为模拟，尺寸不代表真实比例。' : 'Simulated surface · Size not to scale');
    document.body.append(dialog);
    const pointers = new Map();
    // Cache just one disc. Pinching in the sky only resamples it, with no
    // per-frame noise evaluation or additional textures for the other stars.
    const preview = document.createElement('canvas');
    let cached = '', fromSky = false;
    function draw(ctx, star, intensity, x, y, size) {
        const key = star[0] + '/' + intensity;
        if (cached !== key) {
            preview.width = preview.height = 448;
            const brush = preview.getContext('2d'), pixels = brush.createImageData(448, 448);
            surface(star, intensity).paint(pixels, 320, true);
            brush.putImageData(pixels, 0, 0);
            cached = key;
        }
        ctx.save();
        const w = ctx.canvas.clientWidth, h = ctx.canvas.clientHeight;
        const edge = Math.min(x, w - x, y, h - y);
        ctx.globalAlpha *= clamp((size / fittedDiameter(w, h) - .12) / .88, 0, 1) * clamp(edge / (size / 2), 0, 1);
        ctx.fillStyle = '#04070e';
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = clamp((size - 3) / 8, 0, 1);
        ctx.imageSmoothingQuality = 'medium';
        const width = size * 1.4;
        ctx.drawImage(preview, x - width / 2, y - width / 2, width, width);
        if (size > 48) {
            ctx.globalAlpha *= clamp((size - 48) / 52, 0, 1);
            ctx.font = '12px system-ui';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#c1cedf';
            ctx.fillText(zh ? '3D · 模拟星面' : '3D · Simulated surface', x, y + size / 2 + 30);
        }
        ctx.restore();
    }
    let model, frame = 0, timer = 0;
    const diameter = () => fittedDiameter(canvas.clientWidth, canvas.clientHeight);
    function render(moving = false) {
        if (!dialog.open)
            return;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h)
            return;
        const dpr = Math.min(devicePixelRatio, Math.sqrt((moving ? 85000 : 540000) / (w * h)));
        const width = Math.round(w * dpr), height = Math.round(h * dpr);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        const pixels = ctx.createImageData(width, height);
        model.paint(pixels, diameter() * dpr);
        ctx.putImageData(pixels, 0, 0);
        reset.textContent = model.stops === 0 ? (zh ? '复位' : 'Reset') : model.stops < 10 ?
            (2 ** model.stops).toFixed(1) + '×' : '2^' + model.stops.toFixed(1) + '×';
        reduce.disabled = model.stops <= -1;
    }
    function update() {
        if (!frame)
            frame = requestAnimationFrame(() => { frame = 0; render(true); });
        clearTimeout(timer);
        timer = window.setTimeout(() => render(), 140);
    }
    // Retain pointer capture until both fingers lift, even when a single
    // pinch crosses the boundary back to the sky and then changes direction.
    let below = 0;
    function zoom(change) {
        const next = (below || model.stops) + change;
        if (fromSky && next < 0) {
            below = next;
            dialog.style.opacity = '0';
            returnToSky(-next);
            if (pointers.size < 2)
                dialog.close();
            return;
        }
        if (below) {
            below = 0;
            dialog.style.opacity = '';
            returnToSky(0);
        }
        model.zoom(next - model.stops);
        update();
    }
    reset.setAttribute('aria-label', zh ? '复位模型' : 'Reset model');
    reset.onclick = () => { model.reset(); update(); };
    reduce.onclick = () => zoom(-1);
    increase.onclick = () => zoom(1);
    close.onclick = () => dialog.close();
    dialog.onkeydown = e => {
        e.stopPropagation();
        if (e.key === '+' || e.key === '=')
            zoom(1);
        if (e.key === '-')
            zoom(-1);
    };
    dialog.onclose = () => {
        pointers.clear();
        cancelAnimationFrame(frame);
        frame = 0;
        clearTimeout(timer);
        if (fromSky && !below)
            returnToSky();
    };
    canvas.onwheel = e => { e.preventDefault(); zoom(clamp(-e.deltaY * .003, -2, 2)); };
    const gap = () => { const [a, b] = pointers.values(); return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)); };
    canvas.onpointerdown = e => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    canvas.onlostpointercapture = e => {
        pointers.delete(e.pointerId);
        if (below && pointers.size < 2)
            dialog.close();
    };
    canvas.onpointermove = e => {
        const point = pointers.get(e.pointerId);
        if (!point)
            return;
        const before = pointers.size === 2 ? gap() : 0;
        if (pointers.size === 1)
            model.turn((e.clientX - point.x) * 2 / diameter(), (point.y - e.clientY) * 2 / diameter());
        point.x = e.clientX;
        point.y = e.clientY;
        if (before)
            zoom(Math.log2(gap() / before));
        else
            update();
    };
    new ResizeObserver(() => { if (dialog.open)
        update(); }).observe(canvas);
    function open(star, label, intensity, overflow, origin) {
        if (dialog.open || !isStellar(star[0]))
            return;
        below = 0;
        dialog.style.opacity = '';
        fromSky = overflow !== undefined;
        dialog.classList.toggle('from-sky', fromSky);
        model = surface(star, intensity);
        model.zoom(overflow ?? 0);
        name.textContent = label || star[0];
        const colour = star[6] == null ? (zh ? '色指数缺测 · 中性白' : 'B−V unavailable · Neutral white') :
            'B−V ' + star[6].toFixed(2) + (intensity ? '' : zh ? ' · 已关闭星色' : ' · Colour off');
        meta.textContent = (label && label !== star[0] ? star[0] + '   ·   ' : '') + colour;
        dialog.style.setProperty('--stellar', 'rgb(' + starColor(star[6], 0, 0, intensity) + ')');
        dialog.showModal();
        render(true);
        canvas.getAnimations().forEach(a => a.cancel());
        if (origin && !fromSky && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const x = origin.x - canvas.clientWidth / 2, y = origin.y - canvas.clientHeight / 2;
            const scale = clamp(origin.size / diameter(), .018, 1);
            canvas.animate([{ transform: `translate(${x}px,${y}px) scale(${scale})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.02,.18,1)' });
        }
        update();
    }
    return { draw, open, get active() { return dialog.open && fromSky; }, zoom,
        size: (w, h, fov, fit) => fittedDiameter(w, h) * Math.min(1, (fit / fov) ** 2.2) };
}
