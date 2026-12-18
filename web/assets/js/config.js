import { parse } from './vendor/smol-toml/index.js';
import { clamp, validSite } from './sky.js';
export const defaultAccent = '#e4c592';
export async function loadConfig() {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j;
    const defaults = await (await fetch('fieldsky.config.toml')).text();
    const stored = !window.FieldSky && localStorage.getItem('fieldsky.config.source') === defaults ? localStorage.getItem('fieldsky.config.toml') : null;
    if (!window.FieldSky && !stored) {
        localStorage.removeItem('fieldsky.config.toml');
        localStorage.setItem('fieldsky.config.source', defaults);
    }
    const c = parse(stored ?? defaults);
    if (!c.guide?.starModel && !c.features.starModel) {
        c.features.starModel = { enabled: true };
        (c.guide ?? (c.guide = {})).starModel = 'features.starModel 开启恒星卡的 3D 模型。选中可见恒星后用双指或滚轮放大，星点逐渐变成小球。fitFov 指定进入三维近景的视场角（默认 8 度，值越大进入越早）。反向捏合退回星图，关闭回到放大前的视场。平移松开星点，无目标时仍可到 view.minFov。拖动旋转，双指缩放，点倍率复位。颜色沿用 colorStars 和 B−V，缺测显示中性白。模型尺寸、表面和连续放大的纹理均为示意。';
    }
    if (c.features.starModel) {
        const fit = (_a = c.features.starModel).fitFov ?? (_a.fitFov = 8);
        if (!Number.isFinite(fit) || fit <= 0)
            throw Error('features.starModel.fitFov');
    }
    // Older Android installations keep the bundled 8° stop in the saved TOML.
    if (!c.guide?.deepZoom) {
        if (c.view.minFov === 8)
            c.view.minFov = .25;
        (c.guide ?? (c.guide = {})).deepZoom = 'view.minFov 控制双指、滚轮和 sky_zoom 的最小视场角。默认 0.25 度，相对 64 度起始视场放大 256 倍。星表仍到 9 等，日月圆面为示意图。';
    }
    if (!c.guide?.zoomStars && !c.features.zoomStars) {
        c.features.zoomStars = { enabled: true, startFov: 64, file: 'sky/faint.bin' };
        (c.guide ?? (c.guide = {})).zoomStars = '开启 features.zoomStars 后，星等滑杆设置广角基准。视场小于 startFov（默认 64 度）时，每放大一倍多显示约 2.1 等，最深至 9 等。file 为离线分区星表，仅在需要 6 等以外的星点时加载。加载失败仍可显示原有亮星。';
    }
    if (!c.guide?.aiChat && !c.features.aiChat) {
        c.features.aiChat = { enabled: true };
        (c.guide ?? (c.guide = {})).aiChat = 'features.aiChat + skyTools: Android debug, ./dev ai';
        if (!c.layout.top.includes('aiChat'))
            c.layout.top.unshift('aiChat');
    }
    // Android retains its TOML on upgrade. Migrate the old default only once.
    if (!c.guide?.observation) {
        if (c.interface?.accent === '#93d9d0')
            c.interface.accent = defaultAccent;
        (c.guide ?? (c.guide = {})).observation = '点击观测地点中的城市名可离线搜索，点击地景预览可切换场景。interface.accent 控制选中和确认颜色。';
    }
    if (!c.guide?.readout) {
        c.layout.readout = c.layout.readout.filter(id => id !== 'coordinates');
        (c.guide ?? (c.guide = {})).readout = 'Add coordinates to layout.readout to show azimuth and altitude.';
    }
    // Saved Android settings contain the old tracking button default.
    if (!c.guide?.targetLabel) {
        if (c.features.target)
            Object.assign(c.features.target, { trackOnTap: false, description: '显示选中天体名称，默认不响应点击。' });
        const guide = c.guide ?? (c.guide = {});
        guide.readout = '底部默认只显示所选天体的名称。如需方位和高度，在 layout.readout 中加入 coordinates。';
        guide.targetLabel = '星名默认是纯文字。将 features.target.trackOnTap 设为 true 可恢复点击星名跟踪天体。';
    }
    if (c.features.milkyWay && c.features.milkyWay.intensity === undefined) {
        c.features.milkyWay.intensity = .56;
        c.features.milkyWay.description = '离线 Gaia DR2 银河底图。intensity 设置亮度（0–1），白天随晨昏光自然淡出。';
    }
    if (c.features.target)
        (_b = c.features.target).trackOnTap ?? (_b.trackOnTap = false);
    if (c.features.ground) {
        (_c = c.features.ground).keepGroundOnPan ?? (_c.keepGroundOnPan = true);
        (_d = c.features.ground).initial ?? (_d.initial = true);
        (_e = c.features.ground).dynamic ?? (_e.dynamic = true);
    }
    if (!c.guide?.objectDetails && !c.features.objectDetails) {
        c.features.objectDetails = { enabled: true, catalog: 'encyclopedia/index.json' };
        (c.guide ?? (c.guide = {})).objectDetails = 'features.objectDetails: catalog (assets), openOnSearch, showIllustration, showObservation, showRelated';
    }
    // Only upgrade saved configurations predating the music guide.
    if (!c.guide?.music && !c.features.music && !c.presets.music) {
        c.features.music = { enabled: true, file: 'music/cygnus.mp3', volume: 0.25 };
        (c.guide ?? (c.guide = {})).music = 'features.music: file (assets), volume (0–1)';
        if (!c.layout.top.includes('music'))
            c.layout.top.push('music');
    }
    if (c.features.music && c.features.music.catalog === undefined)
        c.features.music.catalog = 'music/tracks.json';
    if (!c.guide?.searchMenu && !c.features.weather && c.layout.top.includes('search') && !c.layout.top.includes('weather')) {
        c.features.weather = { enabled: true, maxCloud: 40, maxRain: 20, sunBelow: 12 };
        c.layout.top.splice(c.layout.top.indexOf('search') + 1, 0, 'weather');
    }
    // Retire the old home shortcut without losing custom menu placements.
    const icons = (_f = c.layout).icons ?? (_f.icons = {});
    if (icons.search) {
        if (icons.search.visible !== false && !c.layout.top.includes('search') && !c.layout.bottom.includes('search'))
            c.layout.top.unshift('search');
        delete icons.search;
    }
    if (c.layout.iconOrder)
        c.layout.iconOrder = c.layout.iconOrder.filter(key => key !== 'search');
    if (!c.guide?.searchMenu) {
        const guide = c.guide ?? (c.guide = {});
        guide.searchMenu = '工具菜单中的 search 打开天体搜索，features.search 同时控制手动和 AI 搜索。';
        guide.icons = 'layout.icons 支持 tools、graphics、follow、speed 和 aiChat。visible 控制显示，xPercent 和 yPercent 设置自由布局位置。';
    }
    if (c.features.aiChat && c.layout.top.includes('aiChat')) {
        icons.aiChat ?? (icons.aiChat = { visible: true, bottomOffsetPx: 72 });
        c.layout.top = c.layout.top.filter(key => key !== 'aiChat');
    }
    if (!c.guide?.speed && !c.features.speed && !c.presets.speed) {
        c.features.speed = { enabled: true };
    }
    if (c.features.speed && c.features.speed.defaultRate === undefined) {
        c.features.speed.defaultRate = 300;
        (c.guide ?? (c.guide = {})).speed = 'features.speed.defaultRate: 300× (−1101–2003×) / layout.icons.speed';
    }
    if (c.features.speed)
        icons.speed ?? (icons.speed = { visible: true, bottomOffsetPx: 208 });
    // Android retains the previous TOML. Only migrate former defaults once.
    if (!c.guide?.timeline && c.time.hoursEachSide === 20)
        c.time.hoursEachSide = 1;
    if (!c.guide?.speedSwipe) {
        if (c.time.glideMs === 220)
            c.time.glideMs = 850;
        const guide = c.guide ?? (c.guide = {});
        guide.timeline = 'time.hoursEachSide 控制半条时间尺对应的小时数，time.stepMinutes 控制落定步长，time.glideMs 控制减速时长（0–1600 毫秒，0 关闭）。';
        guide.speedSwipe = '向左快划快进，向右快划后退。features.speed.swipePxPerMs 为快划速度门槛（CSS 像素/毫秒，0 关闭）。';
        guide.speed = 'features.speed.defaultRate 设置启动倍速（−1101 至 2003），负数后退，0 暂停，1 正常走时。';
    }
    (_g = c.time).glideMs ?? (_g.glideMs = 850);
    if (c.features.speed) {
        const threshold = (_h = c.features.speed).swipePxPerMs ?? (_h.swipePxPerMs = 1.1);
        if (!Number.isFinite(threshold) || threshold < 0)
            throw Error('features.speed.swipePxPerMs');
    }
    if (!icons.follow && c.layout.top.includes('follow')) {
        icons.follow = { visible: true, bottomOffsetPx: 104 };
        c.layout.top = c.layout.top.filter(key => key !== 'follow');
    }
    // Keep the previous all-lines preference when upgrading a saved configuration.
    if (c.features.lines?.enabled)
        (_j = c.features).centerLines ?? (_j.centerLines = { enabled: true, initial: false, stepMs: 240 });
    c.observer ?? (c.observer = null);
    for (const entry of Object.values(c.theme.entries))
        entry.manifest ?? (entry.manifest = null);
    if (![1, 2].includes(c.version) || !['preview', 'stellarium'].includes(c.engine))
        throw Error('fieldsky.config.toml: version / engine');
    if (!Object.prototype.hasOwnProperty.call(c.theme.entries, c.theme.active))
        throw Error('theme.active');
    if (c.observer !== null && !validSite(c.observer))
        throw Error('observer');
    for (const [key, r] of Object.entries({ brightness: c.brightness, magnitude: c.magnitude })) {
        if (![r.value, r.min, r.max, r.step].every(Number.isFinite) || r.step <= 0 || r.min >= r.max || r.value < r.min || r.value > r.max)
            throw Error(key);
    }
    if (!(c.time.hoursEachSide > 0 && c.time.stepMinutes > 0 && c.time.firstYear <= c.time.lastYear
        && Number.isFinite(c.time.glideMs) && c.time.glideMs >= 0 && c.time.glideMs <= 1600))
        throw Error('time');
    if (!(c.view.minFov > 0 && c.view.minFov <= c.view.fov && c.view.fov <= c.view.maxFov && c.view.maxFov < 180))
        throw Error('view.fov');
    return c;
}
export function rangeInput(input, r, saved) {
    input.min = String(r.min);
    input.max = String(r.max);
    input.step = String(r.step);
    const value = saved === null ? r.value : Number(saved);
    input.value = String(Number.isFinite(value) ? clamp(value, r.min, r.max) : r.value);
    return Number(input.value);
}
export function applyLayout(c, activate) {
    var _a, _b, _c, _d;
    const ids = { aiChat: 'ai-chat', speed: 'speed', search: 'search', weather: 'weather', starVerse: 'verse-control', time: 'time-toggle', location: 'place', follow: 'follow', night: 'night', music: 'music-control',
        constellations: 'constellations', terrain: 'terrain-row', brightness: 'dimmer', magnitude: 'star-filter', coordinates: 'coordinates', target: 'target' };
    if (!c.features.constellations && [...c.layout.top, ...c.layout.bottom, ...c.layout.readout, ...(c.layout.floating ?? []).map(item => item.id)].some(id => id === 'lines' || id === 'art')) {
        c.features.constellations = { enabled: true };
        (_a = c.features).centerArt ?? (_a.centerArt = { enabled: true, initial: false });
        (_b = c.features).boundaries ?? (_b.boundaries = { enabled: true, initial: false });
        const migrate = (id) => id === 'lines' || id === 'art' ? 'constellations' : id;
        for (const slot of ['top', 'bottom', 'readout'])
            c.layout[slot] = Array.from(new Set(c.layout[slot].map(migrate)));
        for (const item of c.layout.floating ?? [])
            item.id = migrate(item.id);
    }
    if (c.features.ground && !c.features.terrain && c.layout.bottom.includes('constellations') && !c.layout.bottom.includes('terrain')) {
        c.features.terrain = { enabled: true };
        c.layout.bottom.push('terrain');
    }
    if (c.features.constellations && c.features.constellationNames === undefined)
        c.features.constellationNames = { enabled: true, initial: true };
    if (c.features.constellationNames?.enabled)
        (_c = c.features).centerNames ?? (_c.centerNames = { enabled: true, initial: false });
    if (c.features.boundaries?.enabled)
        (_d = c.features).centerBoundaries ?? (_d.centerBoundaries = { enabled: true, initial: false });
    const controls = new Map();
    for (const [key, id] of Object.entries(ids)) {
        const node = document.getElementById(id);
        node.hidden = true;
        if (key === 'aiChat' && (!c.features.skyTools?.enabled || !window.FieldSky?.supportsChat?.()))
            continue;
        if (c.features[key]?.enabled && (key !== 'terrain' || c.features.ground?.enabled))
            controls.set(key, node);
    }
    for (const [key, preset] of Object.entries(c.presets)) {
        if (key in ids || typeof preset.label !== 'string')
            throw Error('presets.' + key);
        const button = document.createElement('button');
        button.textContent = preset.label;
        button.onclick = () => activate(preset);
        controls.set(key, button);
    }
    const used = new Set();
    for (const id of ['speed', 'follow', 'aiChat']) {
        const icon = c.layout.icons?.[id];
        const button = controls.get(id);
        if (!icon || !button)
            continue;
        used.add(id);
        document.querySelector('main').append(button);
        button.classList.add('shortcut');
        button.hidden = icon.visible === false;
        button.title = button.textContent;
        button.setAttribute('aria-label', button.title);
        if (id === 'follow' && !button.hidden)
            document.getElementById('view-mode').hidden = true;
    }
    // Keep the saved menu layout intact so hiding the shortcut restores the time control.
    const speed = controls.get('speed');
    if (speed?.classList.contains('shortcut') && !speed.hidden && controls.has('time') && c.layout.top.includes('time')) {
        used.add('time');
        const panel = document.getElementById('time-panel');
        document.getElementById('speed-settings').before(panel);
        panel.hidden = false;
        document.getElementById('live').hidden = true;
    }
    for (const slot of ['top', 'readout', 'bottom']) {
        const host = document.getElementById('slot-' + slot);
        for (const key of c.layout[slot]) {
            const node = controls.get(key);
            if (node && !used.has(key)) {
                host.append(node);
                node.hidden = false;
                used.add(key);
            }
        }
        if (slot === 'top')
            host.append(document.getElementById('dock-toggle'));
    }
    for (const item of c.layout.floating ?? []) {
        const node = controls.get(item.id);
        if (!node || used.has(item.id))
            continue;
        const holder = document.createElement('div');
        holder.className = 'positioned-control';
        holder.style.left = clamp(item.xPercent, 0, 100) + '%';
        holder.style.top = clamp(item.yPercent, 0, 100) + '%';
        holder.style.transform = 'translate(' + (-clamp(item.xPercent, 0, 100)) + '%,' + (-clamp(item.yPercent, 0, 100)) + '%)';
        holder.append(node);
        document.getElementById('slot-floating').append(holder);
        node.hidden = false;
        used.add(item.id);
    }
    const timeButton = document.getElementById('time-toggle');
    if (!timeButton.hidden && timeButton.closest('.corner'))
        timeButton.after(document.getElementById('time-panel'));
    for (const menu of Array.from(document.querySelectorAll('.corner'))) {
        const icon = menu.id === 'tools-menu' ? 'tools' : 'graphics';
        menu.hidden = c.layout.icons?.[icon]?.visible === false || !menu.querySelector('.menu-frame > :not([hidden]):not(#panel):not(#time-panel)');
    }
}
