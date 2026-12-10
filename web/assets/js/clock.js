const day = 86400000;
export function observationClock(locale, redraw) {
    const panel = document.getElementById('time-panel');
    const toggle = document.getElementById('time-toggle');
    const date = document.getElementById('date');
    const strip = document.getElementById('timeline');
    const output = document.getElementById('clock-value');
    const format = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
    let epoch = null;
    let base = 0;
    let dragging = null;
    const now = () => dragging ?? (epoch === null ? Date.now() : epoch + performance.now() - base);
    const earliest = +new Date(1800, 0, 1);
    const latest = +new Date(2051, 0, 1) - 1;
    const bounded = (ms) => Math.max(earliest, Math.min(latest, ms));
    const set = (ms) => {
        epoch = ms === null ? null : bounded(ms);
        base = performance.now();
        dragging = null;
        strip.value = '0';
        redraw();
    };
    function refresh() {
        if (panel.hidden)
            return;
        const d = new Date(now());
        output.textContent = format.format(d);
        if (document.activeElement !== date)
            date.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    toggle.onclick = () => {
        stopRepeat();
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
        refresh();
    };
    date.onchange = () => {
        const ms = new Date(date.value).getTime();
        if (date.validity.valid && Number.isFinite(ms)) {
            set(ms);
            refresh();
        }
    };
    let origin = 0;
    let pointer = null;
    let startX = 0;
    strip.onpointerdown = e => {
        if (pointer !== null)
            return;
        e.preventDefault();
        origin = now();
        dragging = origin;
        startX = e.clientX;
        pointer = e.pointerId;
        strip.setPointerCapture(pointer);
    };
    strip.onpointermove = e => {
        if (e.pointerId !== pointer)
            return;
        const fraction = (e.clientX - startX) / Math.max(1, strip.clientWidth);
        dragging = bounded(origin + fraction * day);
        strip.value = String(fraction * 1440);
        redraw();
    };
    const finishDrag = (e) => {
        if (e.pointerId !== pointer)
            return;
        pointer = null;
        set(now());
    };
    strip.onpointerup = strip.onpointercancel = strip.onlostpointercapture = finishDrag;
    // Native keyboard and assistive-technology range increments are minutes.
    strip.oninput = () => {
        if (pointer === null)
            set(now() + Number(strip.value) * 60000);
    };
    const step = document.getElementById('time-step');
    const choices = ['1', '10', '60', '360', '1440'];
    const saved = localStorage.getItem('minutesPerStep');
    if (saved && choices.includes(saved))
        step.value = saved;
    step.onchange = () => localStorage.setItem('minutesPerStep', step.value);
    let timer = 0;
    let activePointer = null;
    function stopRepeat() {
        window.clearTimeout(timer);
        activePointer = null;
    }
    for (const [id, sign] of [['backward', -1], ['forward', 1]]) {
        const button = document.getElementById(id);
        let repeated = false;
        const advance = () => { set(now() + sign * Number(step.value) * 60000); refresh(); };
        button.onpointerdown = e => {
            if (!e.isPrimary || e.button !== 0)
                return;
            stopRepeat();
            repeated = false;
            activePointer = e.pointerId;
            button.setPointerCapture(e.pointerId);
            const repeat = () => {
                if (activePointer !== e.pointerId || panel.hidden)
                    return;
                repeated = true;
                advance();
                timer = window.setTimeout(repeat, 150);
            };
            timer = window.setTimeout(repeat, 400);
        };
        button.onlostpointercapture = button.onpointerup = button.onpointercancel = e => {
            if (activePointer === e.pointerId)
                stopRepeat();
        };
        button.oncontextmenu = e => e.preventDefault();
        button.onclick = e => {
            if (!repeated || e.detail === 0)
                advance();
            repeated = false;
        };
    }
    window.addEventListener('blur', stopRepeat);
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        stopRepeat(); });
    document.getElementById('live').onclick = () => { set(null); refresh(); };
    return { now, refresh };
}
