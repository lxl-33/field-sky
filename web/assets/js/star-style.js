import { clamp } from './sky.js';
// Keep the magnitude ordering as the constellation fades in.
export function starStyle(magnitude, contrast, boost = 0) {
    const intensity = 10 ** (-.1 * contrast * magnitude);
    const base = clamp(intensity, .21, 1);
    const radius = clamp(.55 + 1.85 * intensity, .65, 4);
    const glow = clamp((1.6 - magnitude) / 3, 0, 1);
    return {
        radius: radius + boost * (.65 + .8 * base),
        alpha: base + (1 - base) * boost * .78,
        glow: glow + (1 - glow) * boost * (.25 + .55 * base)
    };
}
// Display approximation for Johnson B−V. Preserve the original measurements
// for the information sheet. Quantise only the display to bound halo caching.
const neutral = [240, 247, 255];
const stops = [
    [-.5, 130, 176, 255], [-.25, 151, 195, 255], [0, 205, 226, 255], [.35, 250, 249, 255],
    [.65, 255, 239, 209], [1, 255, 211, 156], [1.5, 255, 166, 111], [2, 255, 130, 88], [3.5, 255, 104, 77]
];
const palette = Array.from({ length: 65 }, (_, i) => {
    const bv = i / 16 - .5;
    let j = 1;
    while (stops[j][0] < bv)
        j++;
    const a = stops[j - 1], b = stops[j], t = (bv - a[0]) / (b[0] - a[0]);
    return Array.from({ length: 17 }, (_, level) => neutral.map((white, k) => Math.round(white + (a[k + 1] + (b[k + 1] - a[k + 1]) * t - white) * level / 16)).join(','));
});
export function starColor(bv, mag = 0, fov = 64, intensity = .9) {
    if (bv == null || !Number.isFinite(bv) || bv < -.5 || bv > 3.5 || !intensity)
        return '240,247,255';
    const zoom = clamp((64 - fov) / 56, 0, 1);
    const strength = clamp(intensity * (1 - clamp((mag - 1) / 8, 0, 1) * (.8 - .35 * zoom)), 0, 1);
    return palette[Math.round((bv + .5) * 16)][Math.round(strength * 16)];
}
export function starVisibility(daylight, brightness, enhance) {
    const light = daylight * brightness;
    return enhance ? 1 - .12 * light : (1 - light) ** 2;
}
