import { clamp } from './sky.js';
export function enableMenuDrag(menus, state, save) {
    const bounds = document.createElement('div');
    bounds.className = 'menu-drag-bounds';
    menus[0].parentElement.append(bounds);
    const positions = {};
    for (const menu of menus) {
        const handle = menu.querySelector('summary');
        const panel = menu.querySelector('.menu-frame');
        const key = menu.id + '-position';
        const saved = state[key];
        if (saved && typeof saved.x === 'number' && Number.isFinite(saved.x) && typeof saved.y === 'number' && Number.isFinite(saved.y))
            positions[key] = { x: clamp(saved.x, 0, 1), y: clamp(saved.y, 0, 1) };
        let drag;
        let suppressClick = false;
        function layout() {
            if (menu.hidden)
                return;
            const area = bounds.getBoundingClientRect();
            const position = positions[key];
            if (position) {
                menu.style.left = area.left - bounds.parentElement.getBoundingClientRect().left + position.x * Math.max(0, area.width - handle.offsetWidth) + 'px';
                menu.style.top = area.top - bounds.parentElement.getBoundingClientRect().top + position.y * Math.max(0, area.height - handle.offsetHeight) + 'px';
                menu.style.bottom = 'auto';
            }
            const rect = handle.getBoundingClientRect();
            const width = Math.min(330, area.width);
            panel.style.width = width + 'px';
            panel.style.left = clamp(rect.left, area.left, area.right - width) - rect.left + 'px';
            const above = rect.top - area.top, below = area.bottom - rect.bottom;
            panel.style.top = below >= above ? 'calc(100% + 4px)' : 'auto';
            panel.style.bottom = below >= above ? 'auto' : 'calc(100% + 4px)';
            panel.style.maxHeight = Math.max(0, Math.max(above, below) - 4) + 'px';
        }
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
            const area = bounds.getBoundingClientRect();
            positions[key] = {
                x: clamp((drag.left + dx - area.left) / Math.max(1, area.width - handle.offsetWidth), 0, 1),
                y: clamp((drag.top + dy - area.top) / Math.max(1, area.height - handle.offsetHeight), 0, 1)
            };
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
            if (suppressClick && event.detail > 0)
                event.preventDefault();
            suppressClick = false;
        });
        new ResizeObserver(layout).observe(bounds);
        layout();
    }
    return positions;
}
