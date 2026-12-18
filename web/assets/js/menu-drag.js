import { homeDock, iconKey } from './dock.js';
import { clamp } from './sky.js';
export function configureMenuIcons(menus, settings, draggable, save) {
    const icons = settings.icons ?? (settings.icons = {});
    const bounds = document.createElement('div');
    bounds.className = 'menu-drag-bounds';
    menus[0].parentElement.append(bounds);
    const shortcuts = Array.from(document.querySelectorAll('button.shortcut'));
    const items = [...menus, ...shortcuts];
    const dock = homeDock(items, settings, bounds, save);
    for (const menu of items) {
        const handle = menu.querySelector('summary') ?? menu;
        const panel = menu.querySelector('.menu-frame');
        const id = iconKey(menu);
        const icon = icons[id] ?? (icons[id] = { visible: true });
        icon.bottomOffsetPx ?? (icon.bottomOffsetPx = { tools: 52, graphics: 0, follow: 104, search: 156, speed: 208, aiChat: 72 }[id]);
        let drag;
        let suppressClick = false;
        function layout() {
            if (menu.hidden)
                return;
            if (Number.isFinite(icon.bottomOffsetPx))
                menu.style.setProperty('--icon-offset', icon.bottomOffsetPx + 'px');
            const area = bounds.getBoundingClientRect();
            const { xPercent, yPercent } = icon;
            if (!dock.row() && typeof xPercent === 'number' && Number.isFinite(xPercent) && typeof yPercent === 'number' && Number.isFinite(yPercent)) {
                menu.style.left = area.left - bounds.parentElement.getBoundingClientRect().left + clamp(xPercent, 0, 100) / 100 * Math.max(0, area.width - handle.offsetWidth) + 'px';
                menu.style.top = area.top - bounds.parentElement.getBoundingClientRect().top + clamp(yPercent, 0, 100) / 100 * Math.max(0, area.height - handle.offsetHeight) + 'px';
                menu.style.bottom = 'auto';
            }
            if (!panel)
                return;
            const rect = handle.getBoundingClientRect();
            const row = dock.row(), gap = row ? 17 : 8;
            const width = Math.min(row ? Math.max(320, dock.width()) : 340, area.width - 24);
            const left = row ? area.left + (area.width - width) / 2 : clamp(rect.left, area.left + 12, area.right - width - 12);
            panel.style.width = width + 'px';
            panel.style.left = left - rect.left + 'px';
            const above = rect.top - area.top, below = area.bottom - rect.bottom;
            const offset = 'calc(100% + ' + gap + 'px)';
            panel.style.top = below >= above ? offset : 'auto';
            panel.style.bottom = below >= above ? 'auto' : offset;
            panel.style.maxHeight = Math.max(0, Math.max(above, below) - gap - 8) + 'px';
        }
        menu.addEventListener('skyLayout', layout);
        layout();
        if (!draggable)
            continue;
        handle.classList.add('draggable-menu-handle');
        handle.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0 || drag)
                return;
            const rect = handle.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
            suppressClick = false;
            handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id)
                return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 6)
                return;
            drag.moved = true;
            if (dock.row()) {
                dock.reorder(menu, event.clientX);
                return;
            }
            const area = bounds.getBoundingClientRect();
            icon.xPercent = 100 * clamp((drag.left + dx - area.left) / Math.max(1, area.width - handle.offsetWidth), 0, 1);
            icon.yPercent = 100 * clamp((drag.top + dy - area.top) / Math.max(1, area.height - handle.offsetHeight), 0, 1);
            layout();
        });
        handle.addEventListener('lostpointercapture', event => {
            if (event.pointerId !== drag?.id)
                return;
            suppressClick = drag.moved;
            drag = undefined;
            if (suppressClick)
                save();
        });
        handle.addEventListener('click', event => {
            if (suppressClick && event.detail > 0) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
            suppressClick = false;
        }, true);
    }
}
