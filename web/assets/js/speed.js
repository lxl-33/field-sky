import { maxRate } from './clock.js';
export function speedPicker(clock, msg) {
    const dialog = document.getElementById('speed-editor');
    const trigger = document.getElementById('speed');
    const output = document.getElementById('speed-value');
    const wheels = document.getElementById('speed-wheels');
    const digits = [0, 0, 0, 0];
    const thousands = Math.floor(maxRate / 1000);
    const limit = (i) => i === 0 ? thousands : digits[0] === thousands ? (i === 3 ? maxRate % 10 : 0) : 9;
    const value = () => Number(digits.join(''));
    function preview(active = -1, offset = 0) {
        columns.forEach(({ wheel, rows }, i) => {
            const max = limit(i);
            wheel.setAttribute('aria-valuemax', String(max));
            wheel.setAttribute('aria-disabled', String(max === 0));
            wheel.setAttribute('aria-valuenow', String(digits[i]));
            rows.forEach((row, j) => {
                const n = digits[i] + j - 2;
                row.textContent = max === 9 ? String((n + 10) % 10) : n < 0 || n > max ? '' : String(n);
                row.style.transform = 'translateY(' + (active === i ? offset : 0) + 'px)';
            });
        });
        output.textContent = value() === 0 ? msg.speedPause : value() + '×';
    }
    const columns = msg.speedPlaces.split(',').map((place, i) => {
        const column = document.createElement('div');
        const label = document.createElement('small');
        label.textContent = place;
        // English place names are too long for a single column.
        if (place.length > 2)
            label.textContent = '10' + '³²¹⁰'[i];
        const wheel = document.createElement('div');
        wheel.className = 'speed-wheel';
        if (i === 3)
            wheel.id = 'speed-ones';
        wheel.tabIndex = 0;
        wheel.setAttribute('role', 'spinbutton');
        wheel.setAttribute('aria-label', place);
        wheel.setAttribute('aria-valuemin', '0');
        column.append(label, wheel);
        wheels.append(column);
        const rows = Array.from({ length: 5 }, () => {
            const row = document.createElement('span');
            row.setAttribute('aria-hidden', 'true');
            wheel.append(row);
            return row;
        });
        function render(n, offset = 0) {
            const max = limit(i);
            digits[i] = max === 9 ? (n % 10 + 10) % 10 : Math.max(0, Math.min(n, max));
            if (value() > maxRate)
                load(maxRate);
            preview(i, max !== 9 && digits[i] !== n ? 0 : offset);
        }
        let drag;
        wheel.onpointerdown = e => {
            if (e.button !== 0 || drag || !limit(i))
                return;
            wheel.setPointerCapture(e.pointerId);
            drag = { id: e.pointerId, y: e.clientY, start: digits[i] };
        };
        wheel.onpointermove = e => {
            if (drag?.id !== e.pointerId)
                return;
            const dy = e.clientY - drag.y;
            const step = Math.round(dy / rows[2].offsetHeight);
            render(drag.start - step, dy - step * rows[2].offsetHeight);
        };
        wheel.onpointerup = e => {
            if (drag?.id !== e.pointerId)
                return;
            const row = Math.floor((e.clientY - wheel.getBoundingClientRect().top) / rows[2].offsetHeight);
            render(digits[i] + (Math.abs(e.clientY - drag.y) < 5 ? row - 1 : 0));
            drag = undefined;
        };
        wheel.onlostpointercapture = () => { drag = undefined; render(digits[i]); };
        wheel.onwheel = e => {
            e.preventDefault();
            render(digits[i] + Math.sign(e.deltaY));
        };
        wheel.onkeydown = e => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
                render(digits[i] + (e.key === 'ArrowUp' ? 1 : -1));
            else if (/^\d$/.test(e.key))
                render(Number(e.key));
            else
                return;
            e.preventDefault();
        };
        return { wheel, rows, reset: () => { drag = undefined; } };
    });
    function load(rate) {
        const current = String(rate).padStart(4, '0');
        digits.forEach((_, i) => digits[i] = Number(current[i]));
    }
    function prepare() {
        clock.refresh(true);
        columns.forEach(column => column.reset());
        load(clock.rate());
        preview();
    }
    function update() {
        const text = clock.rate() + '×';
        if (trigger.dataset.rate === text)
            return;
        trigger.dataset.rate = text;
        trigger.toggleAttribute("data-long", text.length > 4);
        const combined = dialog.contains(document.getElementById('time-panel'));
        const title = combined ? msg.time : msg.speed;
        document.getElementById('speed-title').textContent = title;
        document.querySelector('#speed-settings span').hidden = !combined;
        trigger.title = title;
        trigger.setAttribute('aria-label', title + ' ' + text);
    }
    function apply(rate) {
        clock.setRate(rate);
        dialog.close();
    }
    document.getElementById('speed-live').onclick = () => { clock.live(); dialog.close(); };
    document.getElementById('speed-pause').onclick = () => apply(0);
    document.getElementById('speed-normal').onclick = () => apply(1);
    document.getElementById('speed-apply').onclick = () => apply(value());
    return { prepare, update };
}
