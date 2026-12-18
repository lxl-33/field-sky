// Advance from the current opacity so reversals never restart at 0 or 1.
export function transitions(duration) {
    const states = new Map();
    let now = 0;
    let pending = false;
    function opacity(key, visible) {
        if (!duration)
            return Number(visible);
        const state = states.get(key);
        if (!state && !visible)
            return 0;
        const step = state ? Math.max(0, now - state.time) / duration : 0;
        const value = visible ? Math.min(1, (state?.value ?? 0) + step) : Math.max(0, (state?.value ?? 0) - step);
        if (value === 0 && !visible)
            states.delete(key);
        else if (state) {
            state.value = value;
            state.time = now;
        }
        else
            states.set(key, { value, time: now });
        if (value !== Number(visible))
            pending = true;
        return value * value * (3 - 2 * value);
    }
    return {
        begin(time) {
            // A newly changed target must not consume time spent idle.
            if (!pending)
                for (const state of states.values())
                    state.time = time;
            now = time;
            pending = false;
        },
        opacity,
        active: () => pending
    };
}
