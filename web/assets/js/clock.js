export const maxRate = 2003;
const minute = 60000;
export function observationClock(locale, options, redraw) {
    const panel = document.getElementById('time-panel');
    const toggle = document.getElementById('time-toggle');
    const date = document.getElementById('date');
    const strip = document.getElementById('timeline');
    strip.min = String(-options.hoursEachSide * 60);
    strip.max = String(options.hoursEachSide * 60);
    strip.step = String(options.stepMinutes);
    date.min = options.firstYear + '-01-01T00:00';
    date.max = options.lastYear + '-12-31T23:59';
    for (const node of Array.from(document.querySelectorAll('.time-scale [data-hours]'))) {
        node.textContent = node.textContent.replace('{hours}', String(options.hoursEachSide));
    }
    const day = document.getElementById('clock-date');
    const digits = document.getElementById('clock-digits');
    const dayFormat = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' });
    const timeFormat = new Intl.DateTimeFormat(locale, { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    for (const [id, delta] of [['hour-back', -1], ['hour-next', 1]]) {
        document.getElementById(id).onclick = () => { set(now() + delta * 3600000); refresh(); };
    }
    date.onclick = () => {
        try {
            date.showPicker?.();
        }
        catch { /* Native picker may already be open. */ }
    };
    const format = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
    let epoch = null;
    let offsetMinutes = 0;
    let base = 0;
    let rate = 1;
    const now = () => {
        if (epoch === null)
            return Date.now();
        const ms = epoch + (performance.now() - base) * rate;
        if (ms >= latest && rate !== 0) {
            rate = 0;
            epoch = latest;
            offsetMinutes = (latest - Date.now()) / minute;
        }
        return bounded(ms);
    };
    const earliest = +new Date(options.firstYear, 0, 1);
    const latest = +new Date(options.lastYear + 1, 0, 1) - 1;
    const bounded = (ms) => Math.max(earliest, Math.min(latest, ms));
    const set = (ms) => {
        epoch = ms === null ? (rate === 1 ? null : Date.now()) : bounded(ms);
        offsetMinutes = epoch === null ? 0 : (epoch - Date.now()) / minute;
        base = performance.now();
        redraw();
    };
    function refresh(opening = false) {
        if (panel.hidden || (!opening && panel.closest("dialog:not([open])")))
            return;
        const d = new Date(now());
        const dayText = dayFormat.format(d), timeText = timeFormat.format(d);
        if (day.textContent !== dayText)
            day.textContent = dayText;
        if (digits.textContent !== timeText)
            digits.textContent = timeText;
        strip.value = '0';
        // A fixed cursor over a moving scale. One full width spans twice hoursEachSide.
        const span = options.hoursEachSide * 120 * minute;
        const phase = (d.getTime() % span) / span;
        strip.parentElement.style.setProperty('--offset', -phase * Math.max(1, strip.clientWidth - 16) + 'px');
        strip.setAttribute('aria-valuetext', format.format(d));
        if (document.activeElement !== date)
            date.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    toggle.onclick = () => {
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
    function shift(minutes) {
        if (!minutes)
            return;
        set(now() + minutes * minute);
        refresh();
    }
    strip.oninput = () => shift(Number(strip.value));
    strip.onwheel = e => {
        e.preventDefault();
        shift(Math.sign(e.deltaY || e.deltaX) * options.stepMinutes);
    };
    let drag;
    function scrub(x) {
        if (!drag)
            return;
        const steps = Math.round((drag.x - x) * drag.minutesPerPixel / options.stepMinutes);
        set(drag.ms + steps * options.stepMinutes * minute);
        refresh();
    }
    strip.onpointerdown = e => {
        if (drag || e.button !== 0)
            return;
        e.preventDefault();
        strip.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, x: e.clientX, ms: now(), minutesPerPixel: options.hoursEachSide * 120 / Math.max(1, strip.clientWidth - 16) };
    };
    strip.onpointermove = e => { if (e.pointerId === drag?.id)
        scrub(e.clientX); };
    strip.onpointerup = e => {
        if (e.pointerId !== drag?.id)
            return;
        scrub(e.clientX);
        drag = undefined;
    };
    strip.onlostpointercapture = strip.onpointercancel = () => { drag = undefined; };
    function live() { rate = 1; set(null); refresh(); }
    function setRate(value) {
        if (!Number.isInteger(value) || value < 0 || value > maxRate || value === rate)
            return;
        const ms = now();
        rate = value;
        set(ms);
        refresh();
    }
    document.getElementById('live').onclick = live;
    return { now, refresh, live, setRate, rate: () => rate, offset: () => offsetMinutes, setOffset: (minutes) => { set(minutes === 0 ? null : Date.now() + minutes * minute); refresh(); } };
}
