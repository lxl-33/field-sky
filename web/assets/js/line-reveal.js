function breadthLayers(edges) {
    var _a;
    const graph = new Map();
    for (const [a, b] of edges) {
        if (!graph.has(a))
            graph.set(a, []);
        if (!graph.has(b))
            graph.set(b, []);
        graph.get(a).push(b);
        graph.get(b).push(a);
    }
    function distances(root) {
        const depth = new Map([[root, 0]]);
        const queue = [root];
        for (const a of queue)
            for (const b of graph.get(a)) {
                if (depth.has(b))
                    continue;
                depth.set(b, depth.get(a) + 1);
                queue.push(b);
            }
        return depth;
    }
    // Pick a graph center in each component, preferring a branching star on ties.
    const depth = new Map();
    for (const seed of graph.keys()) {
        if (depth.has(seed))
            continue;
        let best = distances(seed), radius = Math.max(...best.values()), degree = graph.get(seed).length;
        for (const star of best.keys()) {
            const candidate = distances(star);
            const r = Math.max(...candidate.values()), d = graph.get(star).length;
            if (r < radius || r === radius && d > degree) {
                best = candidate;
                radius = r;
                degree = d;
            }
        }
        for (const [star, d] of best)
            depth.set(star, d);
    }
    // Keep cycle-closing edges too, always drawing from the nearer endpoint.
    const layers = [];
    for (const [a, b] of edges) {
        const da = depth.get(a), db = depth.get(b);
        const layer = layers[_a = Math.min(da, db)] ?? (layers[_a] = []);
        layer.push(da <= db ? [a, b] : [b, a]);
    }
    return { layers, stars: new Set(Array.from(graph.keys(), n => 'HIP ' + n)), progress: layers.length, active: false };
}
export function lineReveal(catalog, stepMs = 240, maxDurationMs = 1000) {
    const step = Number.isFinite(stepMs) ? Math.max(0, Math.min(3000, stepMs)) : 240;
    const cap = Number.isFinite(maxDurationMs) ? Math.max(0, Math.min(10000, maxDurationMs)) : 1000;
    const plans = new Map();
    const all = { layers: [catalog.lines], stars: undefined, progress: 1, active: false };
    let current, started = 0;
    return (id, now) => {
        if (current !== id) {
            current = id;
            started = now;
        }
        if (!id)
            return all;
        let plan = plans.get(id);
        if (!plan) {
            const [start, count] = catalog.groups[id] ?? [0, 0];
            plan = breadthLayers(catalog.lines.slice(start, start + count));
            plans.set(id, plan);
        }
        const count = plan.layers.length;
        const duration = Math.min(cap, step * count);
        const elapsed = Math.max(0, now - started);
        if (elapsed >= duration)
            return plan;
        return { layers: plan.layers, stars: plan.stars, progress: elapsed * count / duration, active: true };
    };
}
