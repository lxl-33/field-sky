export const minRate = -1101;
export const maxRate = 2003;
const minute = 60000;
export function observationClock(locale, options, redraw, swipePxPerMs = 0) {
    const panel = document.getElementById('time-panel');
    const toggle = document.getElementById('time-toggle');
    const date = document.getElementById('date');
    const strip = document.getElementById('timeline');
    const span = options.hoursEachSide * 120 * minute;
    const step = options.stepMinutes * minute;
    const glideMs = options.glideMs ?? 0;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
    let drag;
    let glide;
    let framePhase = 0;
    function frameDue(elapsed) {
        if (glide)
            return true;
        if (drag || rate === 0)
            return false;
        const period = 1000 / Math.min(60, Math.abs(rate));
        // A 60 Hz WebView may report 16.6 ms. Keep small timing errors from
        // costing a whole refresh, and carry fractions on e.g. 90 Hz screens.
        const jitter = 2;
        const late = elapsed + framePhase - period;
        if (late < -jitter)
            return false;
        // Never replay missed frames after a stall.
        framePhase = late >= period - jitter ? 0 : late;
        return true;
    }
    const now = () => {
        if (drag)
            return drag.preview;
        if (glide) {
            const t = (performance.now() - glide.at) / glideMs;
            if (t < 1)
                return glide.to + (glide.from - glide.to) * (1 - t) ** 3;
            set(glide.to);
        }
        if (epoch === null)
            return Date.now();
        const ms = epoch + (performance.now() - base) * rate;
        if ((ms >= latest && rate > 0) || (ms <= earliest && rate < 0)) {
            rate = 0;
            epoch = bounded(ms);
            offsetMinutes = (epoch - Date.now()) / minute;
            redraw();
        }
        return bounded(ms);
    };
    const earliest = +new Date(options.firstYear, 0, 1);
    const latest = +new Date(options.lastYear + 1, 0, 1) - 1;
    const bounded = (ms) => Math.max(earliest, Math.min(latest, ms));
    const set = (ms) => {
        drag = undefined;
        glide = undefined;
        framePhase = 0;
        epoch = ms === null ? (rate === 1 ? null : Date.now()) : bounded(ms);
        offsetMinutes = epoch === null ? 0 : (epoch - Date.now()) / minute;
        base = performance.now();
        redraw();
    };
    let shownSecond = NaN, shownDay = NaN, inputMinute = NaN;
    function refresh(opening = false, ms = now()) {
        if (panel.hidden || (!opening && panel.closest("dialog:not([open])")))
            return;
        // The scale is two tracks wide. Percentages also work before the dialog opens.
        const phase = ((ms % span) + span) % span / span;
        strip.parentElement.style.setProperty('--offset', -50 * phase + '%');
        const second = Math.floor(ms / 1000);
        if (second !== shownSecond) {
            digits.textContent = timeFormat.format(ms);
            strip.setAttribute('aria-valuetext', format.format(ms));
            shownSecond = second;
        }
        const local = ms - new Date(ms).getTimezoneOffset() * minute;
        const minutes = Math.floor(local / minute), days = Math.floor(minutes / 1440);
        if (days !== shownDay) {
            day.textContent = dayFormat.format(ms);
            shownDay = days;
        }
        if (!drag && !glide && document.activeElement !== date && (minutes !== inputMinute || opening)) {
            date.value = new Date(local).toISOString().slice(0, 16);
            inputMinute = minutes;
        }
    }
    toggle.onclick = () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
        refresh();
    };
    date.onchange = () => {
        inputMinute = NaN;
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
    strip.oninput = () => {
        const delta = Number(strip.value);
        strip.value = '0';
        if (!drag)
            shift(delta);
    };
    // WebView also moves a native range on touch, even after pointerdown
    // was cancelled. Don't apply that absolute position on top of our drag.
    strip.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    strip.onwheel = e => {
        e.preventDefault();
        shift(Math.sign(e.deltaY || e.deltaX) * options.stepMinutes);
    };
    strip.onpointerdown = e => {
        if (drag || e.button !== 0)
            return;
        e.preventDefault();
        strip.setPointerCapture(e.pointerId);
        const start = now();
        if (glide)
            set(start);
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, start, preview: start,
            msPerPixel: span / Math.max(1, strip.clientWidth - 16), lastX: e.clientX, lastAt: e.timeStamp, velocity: 0,
            canSwipe: swipePxPerMs > 0 && e.pointerType === 'touch' };
        redraw();
    };
    // Judge the whole stroke, not a single noisy event. Once a deliberate
    // time drag has started, speeding up near the end cannot change playback.
    function swipeRate(d, e) {
        if (!d.canSwipe)
            return;
        const dx = d.x - e.clientX, distance = Math.abs(dx);
        const speed = distance / Math.max(16, e.timeStamp - d.at);
        if (speed < swipePxPerMs || distance < Math.abs(d.y - e.clientY) * 1.5) {
            if (distance >= 12)
                d.canSwipe = false;
            return;
        }
        if (distance < 40)
            return 0; // Wait for enough travel before choosing a speed.
        // Start at 300× and increase in 50× steps as the swipe gets faster.
        const magnitude = 50 * Math.round((300 + 900 * (speed / swipePxPerMs - 1)) / 50);
        return Math.min(maxRate, Math.max(minRate, Math.sign(dx) * magnitude));
    }
    strip.onpointermove = e => {
        if (e.pointerId !== drag?.id)
            return;
        // Only the latest position reaches the next sky frame. Keep the saved
        // offset and playback rate untouched throughout the preview.
        const dt = e.timeStamp - drag.lastAt;
        const speed = (drag.lastX - e.clientX) / Math.max(8, dt);
        drag.velocity = dt < 80 && speed * drag.velocity > 0 ? .6 * speed + .4 * drag.velocity : speed;
        drag.lastAt = e.timeStamp;
        drag.lastX = e.clientX;
        const candidate = swipeRate(drag, e);
        const speedChoice = candidate || undefined;
        const preview = candidate !== undefined ? drag.start : bounded(drag.start + (drag.x - e.clientX) * drag.msPerPixel);
        if (preview === drag.preview && speedChoice === drag.swipeRate)
            return;
        drag.swipeRate = speedChoice;
        drag.preview = preview;
        redraw();
    };
    strip.onpointerup = e => {
        if (e.pointerId !== drag?.id)
            return;
        const { x, start, msPerPixel, lastAt, velocity } = drag;
        // Touch release can arrive a frame later with the same coordinates.
        const choice = e.clientX === drag.lastX ? drag.swipeRate : swipeRate(drag, e);
        if (choice) {
            // Holding a speed preview cancels it without jumping along the ruler.
            if (e.timeStamp - lastAt < 80)
                rate = choice;
            set(epoch === null && rate === 1 ? null : start);
            refresh();
            return;
        }
        const delta = (x - e.clientX) * msPerPixel;
        const from = bounded(start + delta);
        // Match the initial slope of the cubic to the release velocity.
        // A deliberate stop, a fine adjustment or a mouse drag lands precisely.
        const flick = e.pointerType === 'touch' && Math.abs(x - e.clientX) >= 10 && e.timeStamp - lastAt < 70 && !reducedMotion.matches;
        const travel = flick ? Math.max(0, Math.abs(velocity) - .15) * glideMs / 3 * msPerPixel : 0;
        const extra = Math.sign(velocity) * Math.min(travel, span / 6, 20 * minute);
        const to = bounded(start + Math.round((delta + extra) / step) * step);
        if (extra && (to - from) * extra > 0) {
            drag = undefined;
            glide = { at: performance.now(), from, to };
            redraw();
        }
        else
            set(to === start && epoch === null ? null : to);
        refresh();
    };
    strip.onlostpointercapture = strip.onpointercancel = e => {
        if (e.pointerId !== drag?.id)
            return;
        drag = undefined;
        redraw();
    };
    function live() { rate = 1; set(null); refresh(); }
    function setRate(value) {
        if (!Number.isInteger(value) || value < minRate || value > maxRate || (value === rate && !glide && !drag))
            return;
        const ms = now();
        rate = value;
        set(ms);
        refresh();
    }
    document.getElementById('live').onclick = live;
    return { now, refresh, frameDue, live, setRate, rate: () => rate, canSwipe: swipePxPerMs > 0, swipeRate: () => drag?.swipeRate,
        offset: () => offsetMinutes, setOffset: (minutes) => { set(minutes === 0 ? null : Date.now() + minutes * minute); refresh(); } };
}
