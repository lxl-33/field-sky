export function lineReveal(catalog, stepMs = 240) {
    const duration = Number.isFinite(stepMs) ? Math.max(0, Math.min(3000, stepMs)) : 240;
    let current, started = 0;
    const stars = new Set();
    return (id, now) => {
        const [start, count] = id ? catalog.groups[id] ?? [0, 0] : [0, catalog.lines.length];
        if (current !== id) {
            current = id;
            started = now;
            stars.clear();
            if (id)
                for (let i = start; i < start + count; i++) {
                    const [a, b] = catalog.lines[i];
                    stars.add('HIP ' + a);
                    stars.add('HIP ' + b);
                }
        }
        const progress = id && duration ? Math.min(count, Math.max(0, now - started) / duration) : count;
        return { start, end: start + Math.ceil(progress), fraction: progress % 1 || 1, active: progress < count, stars: id ? stars : undefined };
    };
}
