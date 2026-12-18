import { language } from './i18n.js';
const order = ['search', 'follow', 'speed', 'graphics', 'tools', 'aiChat'];
const symbols = {
    search: 'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 0 1 13.6 0ZM15.1 15.3l5.5 5.5',
    follow: 'M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM12 2v4m0 12v4M2 12h4m12 0h4',
    speed: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6.8V12l3.8 2.2',
    graphics: 'M2.5 7.5 12 3l9.5 4.5L12 12 2.5 7.5ZM2.5 12l9.5 4.5 9.5-4.5M2.5 16.5 12 21l9.5-4.5',
    tools: 'M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    aiChat: 'M12 .5 13.25 7.3 17.7 4.4 14.7 8.7 22.5 10 14.7 11.3 17.7 15.6 13.25 12.7 12 19.5 10.75 12.7 6.3 15.6 9.3 11.3 1.5 10 9.3 8.7 6.3 4.4 10.75 7.3ZM1.5 22Q12 18.5 22.5 22Q12 21.9 1.5 22Z'
};
export const iconKey = (el) => el.id === 'ai-chat' ? 'aiChat' : el.id.replace(/-menu$/, '');
export function homeDock(items, layout, bounds, save) {
    const main = bounds.parentElement;
    const dock = document.createElement('div');
    dock.id = 'home-dock';
    main.append(dock);
    const toggle = document.getElementById('dock-toggle');
    const { tag, messages } = language([document.documentElement.lang]);
    const zh = tag.startsWith('zh');
    const labels = zh ? ['搜索', '跟随', '时间', '图层', '工具', messages.chatName] : ['Search', 'Follow', 'Time', 'Layers', 'Tools', messages.chatName];
    const keys = [...new Set([...(layout.iconOrder ?? []), ...order])].filter((key) => order.includes(key));
    const original = new Map();
    for (const item of items) {
        original.set(item, item.style.cssText);
        const key = iconKey(item);
        const handle = item.querySelector('summary') ?? item;
        handle.classList.add('home-action');
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(icon.namespaceURI, 'path');
        path.setAttribute('d', symbols[key]);
        icon.append(path);
        if (key === 'follow') {
            const center = document.createElementNS(icon.namespaceURI, 'circle');
            center.setAttribute('cx', '12');
            center.setAttribute('cy', '12');
            center.setAttribute('r', '2');
            icon.append(center);
            handle.dataset.tracking = zh ? '跟随中' : 'Tracking';
        }
        handle.querySelector('svg')?.remove();
        if (item.matches('button'))
            handle.replaceChildren();
        handle.append(icon);
        handle.dataset.caption = labels[order.indexOf(key)];
    }
    const members = () => items.filter(item => !item.hidden && !item.hasAttribute('data-ai-hidden')).sort((a, b) => keys.indexOf(iconKey(a)) - keys.indexOf(iconKey(b)));
    function arrange() {
        const row = layout.iconRow !== false;
        const active = members();
        main.classList.toggle('icon-row', row && active.length > 0);
        toggle.setAttribute('aria-pressed', String(row));
        dock.hidden = !row || !active.length;
        if (!row)
            return;
        const area = bounds.getBoundingClientRect();
        const width = Math.min(70 * active.length + 12, area.width - 24);
        const left = area.left - main.getBoundingClientRect().left + (area.width - width) / 2;
        dock.style.width = width + 'px';
        dock.style.left = left + 'px';
        active.forEach((item, i) => {
            item.style.left = (left + 6 + (width - 12) * (i + .5) / active.length - 22) + 'px';
            item.style.top = 'auto';
            item.style.bottom = 'calc(env(safe-area-inset-bottom) + 17px)';
        });
    }
    function refresh() {
        arrange();
        for (const item of items)
            item.dispatchEvent(new Event('skyLayout'));
    }
    function reorder(item, x) {
        const active = members();
        const rect = dock.getBoundingClientRect();
        const dest = active[Math.min(active.length - 1, Math.max(0, Math.floor((x - rect.left - 6) / (rect.width - 12) * active.length)))];
        if (!dest || dest === item)
            return;
        const from = keys.indexOf(iconKey(item)), to = keys.indexOf(iconKey(dest));
        keys.splice(from, 1);
        keys.splice(to, 0, iconKey(item));
        layout.iconOrder = keys;
        refresh();
    }
    toggle.onclick = () => {
        layout.iconRow = layout.iconRow === false;
        for (const item of items)
            item.style.cssText = original.get(item);
        refresh();
        save();
    };
    new ResizeObserver(refresh).observe(bounds);
    main.addEventListener('skyDock', refresh);
    arrange();
    return { row: () => layout.iconRow !== false, reorder, width: () => dock.getBoundingClientRect().width };
}
