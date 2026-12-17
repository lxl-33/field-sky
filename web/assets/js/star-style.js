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
