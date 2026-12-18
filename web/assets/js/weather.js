import { rad, clamp } from './sky.js';
import { solarDirections } from './solar.js';
const hour = 3600000;
function moonlight(sun, moon) {
    const separation = Math.sin(sun.alt * rad) * Math.sin(moon.alt * rad) +
        Math.cos(sun.alt * rad) * Math.cos(moon.alt * rad) * Math.cos((sun.az - moon.az) * rad);
    return (1 - separation) / 2 * Math.max(0, Math.sin(moon.alt * rad));
}
export function nextWindow(data, site, now, options) {
    const h = data.hourly;
    const cloudLimit = clamp(options.maxCloud ?? 40, 0, 100);
    const rainLimit = clamp(options.maxRain ?? 20, 0, 100);
    const darkness = clamp(options.sunBelow ?? 12, 0, 18);
    let best;
    const hours = h.time.map((stamp, i) => {
        const start = stamp * 1000;
        if (start < now - hour)
            return null;
        const sky = solarDirections(site, start);
        const sun = sky.get('Sun');
        return { start, alt: sun.alt, moon: moonlight(sun, sky.get('Moon')), cloud: h.cloud_cover[i],
            rain: h.precipitation_probability[i], code: h.weather_code[i] };
    });
    for (let i = 0; i < hours.length - 2; i++) {
        const a = hours[i], b = hours[i + 1], c = hours[i + 2];
        if (!a || !b || !c || a.start < now || b.start - a.start !== hour || c.start - b.start !== hour)
            continue;
        const altitude = Math.max(a.alt, b.alt, c.alt);
        if (altitude > -darkness) {
            if (best)
                break;
            continue;
        }
        if ([a, b, c].some(p => ![p.cloud, p.rain, p.code].every(Number.isFinite) || p.code > 3))
            continue;
        const cloud = Math.max(a.cloud, b.cloud, c.cloud), rain = Math.max(a.rain, b.rain, c.rain);
        if (cloud > cloudLimit || rain > rainLimit)
            continue;
        const moon = (a.moon + b.moon + c.moon) / 3;
        const score = cloud + rain * .6 + moon * 30 + Math.max(0, 18 + altitude) * 3;
        if (!best || score < best.score)
            best = { start: a.start, end: c.start, cloud, rain, moon, score };
    }
    return best;
}
async function forecast(site, signal) {
    const latitude = site.lat.toFixed(2), longitude = site.lon.toFixed(2);
    const query = new URLSearchParams({ latitude, longitude, timezone: 'auto', timeformat: 'unixtime', forecast_days: '7',
        current: 'temperature_2m,cloud_cover,weather_code,wind_speed_10m', hourly: 'cloud_cover,precipitation_probability,weather_code' });
    const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query, { signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!response.ok)
        throw Error('forecast');
    const data = await response.json();
    const c = data.current;
    if (![c.time, c.temperature_2m, c.cloud_cover, c.weather_code, c.wind_speed_10m].every(Number.isFinite))
        throw Error('incomplete');
    return data;
}
export async function skyWeather(site, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const data = await forecast(site, controller.signal);
        const c = data.current, best = nextWindow(data, site, Date.now(), options);
        const format = new Intl.DateTimeFormat('sv-SE', { timeZone: data.timezone, dateStyle: 'short', timeStyle: 'short' });
        return { source: 'Open-Meteo', timezone: data.timezone, localTime: format.format(c.time * 1000),
            temperatureC: c.temperature_2m, cloudPercent: c.cloud_cover, windKmh: c.wind_speed_10m, weatherCode: c.weather_code,
            nextWindow: best ? { start: format.format(best.start), end: format.format(best.end), maxCloudPercent: best.cloud, maxRainPercent: best.rain } : null };
    }
    catch {
        return { error: 'forecast_unavailable' };
    }
    finally {
        clearTimeout(timer);
    }
}
export function weatherTool(locale, options, getSite) {
    const zh = locale.startsWith('zh');
    const text = (cn, en) => zh ? cn : en;
    const dialog = document.querySelector('#weather-panel');
    const content = document.getElementById('weather-content');
    const refresh = document.getElementById('weather-refresh');
    const trigger = document.getElementById('weather');
    const location = document.getElementById('weather-location');
    let pending;
    function row(value, tag = 'p') {
        const node = document.createElement(tag);
        node.textContent = value;
        content.append(node);
    }
    function describe(code) {
        if (code <= 3)
            return (zh ? ['晴', '晴间少云', '多云', '阴'] : ['Clear', 'Mostly clear', 'Partly cloudy', 'Overcast'])[code];
        if (code <= 48)
            return text('雾', 'Fog');
        if (code >= 95)
            return text('雷暴', 'Thunderstorms');
        if ((code >= 71 && code <= 77) || code >= 85)
            return text('雪', 'Snow');
        return text('雨', 'Rain');
    }
    async function update() {
        pending?.abort();
        content.replaceChildren();
        const site = getSite();
        refresh.hidden = !site;
        location.hidden = !!site || document.getElementById('place').hidden;
        if (!site) {
            row(text('请先设置观测地点。', 'Set an observing site first.'));
            return;
        }
        const latitude = site.lat.toFixed(2), longitude = site.lon.toFixed(2);
        const request = new AbortController();
        pending = request;
        row(text('正在获取天气…', 'Getting forecast…'));
        const timer = setTimeout(() => request.abort(), 15000);
        try {
            const data = await forecast(site, request.signal);
            if (pending !== request)
                return;
            const c = data.current;
            const format = new Intl.DateTimeFormat(locale, { timeZone: data.timezone, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
            const best = nextWindow(data, site, Date.now(), options);
            content.replaceChildren();
            row(latitude + '°, ' + longitude + '° · ' + data.timezone, 'small');
            row(describe(c.weather_code) + '  ' + Math.round(c.temperature_2m) + ' °C', 'strong');
            row(text('云量 ', 'Cloud ') + c.cloud_cover + '%  ·  ' + text('风速 ', 'Wind ') + c.wind_speed_10m + ' km/h');
            row(text('下次推荐观星时段', 'Next stargazing window'), 'h3');
            if (best) {
                row(format.formatRange(best.start, best.end), 'b');
                row(text('云量最高 ', 'Peak cloud ') + best.cloud + '% · ' + text('降水概率最高 ', 'Peak rain chance ') + best.rain + '%');
                row(best.moon < .1 ? text('月光影响小', 'Low moonlight') : best.moon < .4 ? text('月光影响适中', 'Moderate moonlight') : text('月光较强', 'Bright moonlight'));
            }
            else
                row(text('未来 7 天的预报中暂无合适的连续两小时。', 'No suitable two-hour window in the seven-day forecast.'));
            row(text('当地时间 · ', 'Local time · ') + format.format(c.time * 1000), 'small');
        }
        catch {
            if (pending === request)
                content.textContent = text('暂时无法获取天气，请检查网络后重试。', 'Forecast unavailable. Check your connection and retry.');
        }
        finally {
            clearTimeout(timer);
        }
    }
    trigger.onclick = () => {
        const menu = trigger.closest('details');
        if (menu)
            menu.open = false;
        dialog.showModal();
        update();
    };
    dialog.onclose = () => { pending?.abort(); pending = undefined; };
    dialog.querySelector('button').onclick = () => dialog.close();
    refresh.onclick = update;
    location.onclick = () => { dialog.close(); document.getElementById('place').click(); };
}
