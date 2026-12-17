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
// The offline catalogue has no colour index. Tint familiar bright stars by
// spectral family and keep a neutral white for unclassified stars.
const hues = new Map();
for (const [rgb, hips] of [
    ['255,139,91', [27989, 80763, 21421]],
    ['255,193,114', [69673, 37826, 24608, 54061, 3179, 3419, 46390, 72607, 88635, 61084]],
    ['146,199,255', [24436, 65474, 68702, 7588, 25336, 26727, 26311, 25930, 100751, 85927, 86228, 78401, 78820, 80112, 60718, 62434, 33579, 49669, 67301, 58001, 53910, 92855, 95347]],
    ['192,224,255', [32349, 91262, 102098, 97649, 36850, 113368, 65378, 59774, 62956, 90185]]
])
    for (const hip of hips)
        hues.set('HIP ' + hip, rgb);
export function starColor(id) {
    return hues.get(id) ?? '240,247,255';
}
export function starVisibility(daylight, brightness, enhance) {
    const light = daylight * brightness;
    return enhance ? 1 - .12 * light : (1 - light) ** 2;
}
