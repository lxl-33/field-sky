export async function objectDetails(options, zh, name, go) {
    const response = await fetch(options.catalog);
    if (!response.ok)
        throw Error('Object details unavailable');
    const entries = await response.json();
    const lang = zh ? 'zh' : 'en';
    for (const [id, entry] of Object.entries(entries)) {
        const copy = entry[lang];
        if (!copy?.intro || !Array.isArray(copy.sections) || !Array.isArray(copy.facts))
            throw Error('Invalid entry ' + id);
    }
    const sheet = document.createElement('section');
    sheet.id = 'object-details';
    sheet.hidden = true;
    sheet.setAttribute('aria-labelledby', 'object-title');
    document.querySelector('main').append(sheet);
    function add(parent, tag, text = '', cls = '') {
        const node = document.createElement(tag);
        node.className = cls;
        node.textContent = text;
        parent.append(node);
        return node;
    }
    const head = add(sheet, 'header');
    const handle = add(head, 'button', '', 'grip');
    handle.setAttribute('aria-label', zh ? '切换详情高度' : 'Resize details');
    const art = add(head, 'div', '', 'portrait');
    const title = add(head, 'h2');
    title.id = 'object-title';
    const subtitle = add(head, 'small');
    const close = add(head, 'button', '×', 'dismiss');
    close.setAttribute('aria-label', zh ? '关闭' : 'Close');
    const body = add(sheet, 'div', '', 'reading');
    const intro = add(body, 'p');
    const facts = add(body, 'div', '', 'facts');
    const observation = add(body, 'div', '', 'observation');
    const article = add(body, 'article');
    const actions = add(sheet, 'footer');
    const center = add(actions, 'button', zh ? '居中观测' : 'Center');
    const more = add(actions, 'button');
    let current = '', level = 1;
    function resize(next) {
        if (next < 0) {
            sheet.hidden = true;
            current = '';
            return;
        }
        level = Math.min(2, next);
        sheet.dataset.level = String(level);
        body.hidden = actions.hidden = level === 0;
        article.hidden = level !== 2;
        more.textContent = level === 2 ? (zh ? '收起详情  ↓' : 'Less  ↓') : (zh ? '查看详情  ↑' : 'Read more  ↑');
        more.setAttribute('aria-expanded', String(level === 2));
        body.scrollTop = 0;
    }
    close.onclick = () => resize(-1);
    center.onclick = () => { resize(0); go(current); };
    more.onclick = () => resize(level === 2 ? 1 : 2);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden)
        resize(-1); });
    let start = 0;
    head.onpointerdown = e => {
        if (e.target === close)
            return;
        start = e.clientY;
        head.setPointerCapture(e.pointerId);
    };
    head.onpointerup = e => {
        if (!head.hasPointerCapture(e.pointerId))
            return;
        const dy = e.clientY - start;
        if (Math.abs(dy) > 24)
            resize(level - Math.sign(dy));
        else
            resize((level + 1) % 3);
    };
    handle.onclick = e => { if (!e.detail)
        resize((level + 1) % 3); };
    function show(id) {
        const entry = entries[id];
        if (!entry) {
            resize(-1);
            return;
        }
        const copy = entry[lang];
        current = id;
        title.textContent = name(id);
        subtitle.textContent = copy.subtitle;
        intro.textContent = copy.intro;
        art.replaceChildren();
        art.hidden = options.showIllustration === false;
        if (entry.image && !art.hidden) {
            const img = add(art, 'img');
            img.alt = '';
            img.onerror = () => img.remove();
            img.src = entry.image;
        }
        facts.replaceChildren();
        for (const [label, value] of copy.facts) {
            const item = add(facts, 'div');
            add(item, 'small', label);
            add(item, 'strong', value);
        }
        observation.textContent = '';
        observation.hidden = options.showObservation === false;
        article.replaceChildren();
        for (const [heading, text] of copy.sections) {
            add(article, 'h3', heading);
            add(article, 'p', text);
        }
        if (options.showRelated !== false && entries[entry.related]) {
            const link = add(article, 'button', (zh ? '继续寻星  ·  ' : 'Explore  ·  ') + name(entry.related) + '  →');
            link.onclick = () => go(entry.related);
        }
        sheet.hidden = false;
        resize(1);
    }
    return { show, has: (id) => !!entries[id], get current() { return current; },
        get inset() { return !sheet.hidden && level === 1 ? sheet.offsetHeight : 0; },
        update(d, located) {
            if (observation.hidden)
                return;
            observation.textContent = !located ? (zh ? '设置观测地点后可查看方位' : 'Set location for local coordinates') :
                (d.alt < 0 ? (zh ? '地平线下' : 'Below horizon') : (zh ? '地平线上' : 'Above horizon')) +
                    (zh ? '   ·   高度 ' : '   ·   Alt ') + d.alt.toFixed(1) + '°' + (zh ? '   方位 ' : '   Az ') + d.az.toFixed(1) + '°';
        } };
}
