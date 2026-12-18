import { cities, normalizeCity } from './cities.js';
import { rad, validSite } from './sky.js';
const el = (id) => document.getElementById(id);
// Orthographic view. The bundled land strips contain paired coastline crossings
// every two degrees of latitude. No coordinates leave the device to draw this.
function siteGlobe(canvas) {
    const ctx = canvas.getContext('2d');
    const radius = 148;
    let strips = [];
    let site = null;
    let requested = false;
    function draw() {
        const latitude = (site?.lat ?? 25) * rad * .78, longitude = (site?.lon ?? 110) - 12;
        const sin = Math.sin(latitude), cos = Math.cos(latitude);
        function project(lat, lon) {
            const x = (lon - longitude) * rad, y = lat * rad;
            const up = Math.sin(y), forward = Math.cos(x) * Math.cos(y);
            if (up * sin + forward * cos < 0)
                return;
            return [radius * Math.sin(x) * Math.cos(y), radius * (forward * sin - up * cos)];
        }
        ctx.setTransform(1, 0, 0, 1, 180, 180);
        ctx.clearRect(-180, -180, 360, 360);
        function circle(x, y, r) {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        circle(0, 0, radius);
        ctx.fillStyle = '#162534';
        ctx.fill();
        ctx.strokeStyle = '#8396a7';
        ctx.stroke();
        ctx.strokeStyle = '#8396a788';
        ctx.beginPath();
        for (let degree = 0; degree < 360; degree += 3) {
            const x = Math.cos(degree * rad), y = Math.sin(degree * rad);
            const end = degree % 30 === 0 ? 173 : degree % 15 === 0 ? 168 : 162;
            ctx.moveTo(156 * x, 156 * y);
            ctx.lineTo(end * x, end * y);
        }
        ctx.stroke();
        ctx.strokeStyle = '#89a9c444';
        ctx.beginPath();
        function gridLine(point, span) {
            let start = true;
            for (let i = -span; i <= span; i += 2) {
                const p = point(i);
                if (!p) {
                    start = true;
                    continue;
                }
                if (start)
                    ctx.moveTo(p[0], p[1]);
                else
                    ctx.lineTo(p[0], p[1]);
                start = false;
            }
        }
        for (let lon = -180; lon < 180; lon += 30)
            gridLine(lat => project(lat, lon), 90);
        for (let lat = -60; lat <= 60; lat += 30)
            gridLine(delta => project(lat, longitude + delta), 180);
        ctx.stroke();
        ctx.fillStyle = '#96afc3';
        strips.forEach((ends, i) => {
            const lat = i * 2 - 89, step = 2 / Math.cos(lat * rad);
            for (let k = 0; k < ends.length; k += 2) {
                for (let j = Math.ceil(ends[k] / step); j * step < ends[k + 1]; j++) {
                    const p = project(lat, j * step);
                    if (!p)
                        continue;
                    circle(p[0], p[1], 1.7);
                    ctx.fill();
                }
            }
        });
        if (!site)
            return;
        const [x, y] = project(site.lat, site.lon);
        ctx.strokeStyle = ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--accent').trim();
        circle(x, y, 16);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 1;
        circle(x, y, 8);
        ctx.fill();
    }
    return (value) => {
        site = value;
        if (!requested) {
            requested = true;
            // A missing map still leaves the graticule and site marker usable.
            fetch('land.json').then(r => r.json()).then(rows => { strips = rows; draw(); }).catch(() => { requested = false; });
        }
        draw();
    };
}
export function sitePicker(zh, msg) {
    const dialog = el('panel'), form = el('location'), picker = el('city-picker');
    const city = el('city'), query = el('city-query');
    const lat = el('lat'), lon = el('lon');
    const list = el('city-list'), back = el('city-back'), status = el('gpsStatus');
    const submit = form.querySelector('button[type=submit]');
    const globe = siteGlobe(el('site-globe'));
    const name = (row) => row[zh ? 0 : 1];
    const match = (site) => cities.find(([, , a, b]) => a === site.lat && b === site.lon);
    function update(row) {
        const draft = { lat: lat.valueAsNumber, lon: lon.valueAsNumber };
        submit.disabled = !lat.value || !lon.value;
        city.value = row?.[1] ?? '';
        el('city-name').textContent = row ? name(row) : validSite(draft) ? msg.manualSite : msg.chooseCity;
        city.setAttribute('aria-label', row ? name(row) + ', ' + msg.changeCity : msg.chooseCity);
        globe(validSite(draft) ? draft : null);
    }
    function showPicker(open) {
        form.hidden = open;
        picker.hidden = !open;
        dialog.setAttribute('aria-labelledby', open ? 'city-title' : 'place-title');
        dialog.scrollTop = 0;
    }
    function closePicker() {
        showPicker(false);
        city.focus();
    }
    const rows = cities.map(row => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.city = row[1];
        const coords = document.createElement('small');
        coords.textContent = row[2].toFixed(2) + '° N   ' + row[3].toFixed(2) + '° E';
        button.append(name(row), coords);
        button.onclick = () => {
            lat.value = String(row[2]);
            lon.value = String(row[3]);
            status.textContent = '';
            update(row);
            closePicker();
        };
        list.append(button);
        return { button, terms: [row[0], normalizeCity(row[1])] };
    });
    function filter() {
        const q = normalizeCity(query.value);
        for (const { button, terms } of rows)
            button.hidden = !terms.some(s => s.includes(q));
        el('city-empty').hidden = rows.some(({ button }) => !button.hidden);
        list.scrollTop = 0;
    }
    query.placeholder = msg.cityQuery;
    query.setAttribute('aria-label', msg.cityQuery);
    query.oninput = filter;
    query.onkeydown = event => {
        if (event.isComposing || event.key !== 'Enter')
            return;
        event.preventDefault();
        list.querySelector('button:not([hidden])')?.click();
    };
    city.onclick = () => {
        query.value = '';
        filter();
        for (const { button } of rows)
            button.setAttribute('aria-pressed', String(button.dataset.city === city.value));
        showPicker(true);
        el('city-title').focus();
        list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
    };
    back.onclick = closePicker;
    dialog.oncancel = event => {
        if (!picker.hidden) {
            event.preventDefault();
            closePicker();
        }
    };
    lat.oninput = lon.oninput = () => update();
    return {
        prepare(site) {
            showPicker(false);
            lat.value = site?.lat.toFixed(4) ?? '';
            lon.value = site?.lon.toFixed(4) ?? '';
            status.textContent = '';
            update(site ? match(site) : undefined);
        },
        summary(site) {
            const row = match(site);
            el('place-name').textContent = row ? name(row) : msg.manualSite;
        }
    };
}
