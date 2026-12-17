// Distances are approximate. Use calendar months and avoid day-of-month rollover.
export function lightJourney(ms, months, events) {
    const date = new Date(ms);
    const month = date.getFullYear() * 12 + date.getMonth() - months;
    const nearby = events.filter(event => {
        const [y, m] = event.date.split('-').map(Number);
        return Math.abs(y * 12 + m - 1 - month) <= 1;
    });
    return { departure: new Date(Math.floor(month / 12), month % 12, 1), nearby };
}
export async function objectDetails(options, zh, name, go, redraw) {
    const response = await fetch(options.catalog);
    if (!response.ok)
        throw Error('Object details unavailable');
    const entries = await response.json();
    const lang = zh ? 'zh' : 'en';
    for (const [id, entry] of Object.entries(entries)) {
        const copy = entry[lang];
        if (entry.guide && entry.guide.ids.length < 2)
            throw Error('Invalid guide ' + id);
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
    const chapters = add(sheet, 'nav', '', 'chapters');
    chapters.setAttribute('aria-label', zh ? '阅读栏目' : 'Reading sections');
    const body = add(sheet, 'div', '', 'reading');
    const overview = add(body, 'div');
    const intro = add(overview, 'p');
    const earth = add(overview, 'button', '', 'earth-link');
    earth.onclick = () => { resize(2); choose(4); };
    const guide = add(overview, 'button', '', 'guide-toggle');
    const hint = add(overview, 'small', zh ? '有星点不在视野内，试试缩小星图或调整星等。' : 'Zoom out or adjust the magnitude limit to see all stars.');
    let active;
    function highlight(next) {
        hint.hidden = true;
        active = next;
        guide.setAttribute('aria-pressed', String(!!active));
        const label = entries[current]?.guide?.[lang] ?? '';
        guide.textContent = (active ? (zh ? '收起标记' : 'Hide guide') : (zh ? '点亮' : 'Show')) + '  ·  ' + label;
        redraw();
    }
    guide.onclick = () => highlight(active ? undefined : entries[current].guide);
    const facts = add(overview, 'div', '', 'facts');
    const observation = add(overview, 'div', '', 'observation');
    const article = add(overview, 'article');
    const storyPanel = add(body, 'section', '', 'story-panel');
    const related = add(body, 'div', '', 'related');
    let journey;
    let lastMonth = -1, chapter = 0;
    const monthFormat = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { year: 'numeric', month: 'long' });
    const dayFormat = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
    function updateJourney(ms) {
        const entry = entries[current];
        if (!entry?.lightMonths || options.showLightTravel === false)
            return;
        const date = new Date(ms);
        const month = date.getFullYear() * 12 + date.getMonth();
        if (month === lastMonth)
            return;
        lastMonth = month;
        journey = lightJourney(ms, entry.lightMonths, entry.events ?? []);
        const when = monthFormat.format(journey.departure);
        const key = journey.departure.getFullYear() + '-' + String(journey.departure.getMonth() + 1).padStart(2, '0');
        const first = journey.nearby.find(e => e.date.startsWith(key));
        earth.hidden = false;
        earth.textContent = (zh ? '约 ' + when : 'Left around ' + when) + (first ? '  ·  ' + first[lang][0] : '') + '  →';
        if (chapter === 4)
            choose(4);
    }
    function choose(index) {
        chapter = index;
        overview.hidden = index !== 0;
        storyPanel.hidden = index === 0;
        storyPanel.replaceChildren();
        Array.from(chapters.children).forEach((button, i) => button.setAttribute('aria-pressed', String(Number(button.getAttribute('data-chapter') ?? i) === index)));
        if (index === 4 && journey) {
            const when = monthFormat.format(journey.departure);
            add(storyPanel, 'h3', zh ? '星光出发时，地球上发生了什么？' : 'What was happening on Earth?');
            add(storyPanel, 'p', zh ? '从星图的观测日期往回推，这束光约在 ' + when + ' 离开天狼星。距离是估算值，无法确定出发的具体哪一天。' : 'The sky map’s date puts departure around ' + when + '. The distance is approximate, so we cannot name an exact day.');
            if (!journey.nearby.length)
                add(storyPanel, 'p', zh ? '这段时间还没有收录大事记。那时的你在哪里？' : 'No events are stored for these months. Where were you then?');
            for (const event of journey.nearby) {
                const row = add(storyPanel, 'section', '', 'earth-event');
                const [title, text, ...paragraphs] = event[lang];
                add(row, 'time', dayFormat.format(new Date(event.date))).dateTime = event.date;
                add(row, 'h3', title);
                add(row, 'p', text);
                if (paragraphs.length) {
                    const story = add(row, 'details');
                    story.open = event === journey.nearby[0];
                    const summary = add(story, 'summary');
                    add(summary, 'span', zh ? '展开故事' : 'Read story', 'expand-event');
                    add(summary, 'span', zh ? '收起故事' : 'Collapse story', 'collapse-event');
                    for (const paragraph of paragraphs)
                        add(story, 'p', paragraph);
                    add(story, 'cite', event.credit);
                }
                else
                    add(row, 'cite', event.credit);
            }
        }
        else if (index) {
            const copy = entries[current][lang];
            const items = index === 3 ? [copy.poem] : index === 1 ? copy.stories.slice(0, 1) : copy.stories.slice(1);
            for (const item of items) {
                add(storyPanel, 'h3', item.title);
                if (item.quote)
                    add(storyPanel, 'blockquote', item.quote);
                add(storyPanel, 'p', item.body);
                add(storyPanel, 'cite', item.credit);
            }
        }
        body.scrollTop = 0;
    }
    const actions = add(sheet, 'footer');
    const center = add(actions, 'button', zh ? '居中观测' : 'Center');
    const more = add(actions, 'button');
    let current = '', level = 1;
    function resize(next) {
        if (next < 0) {
            sheet.hidden = true;
            current = '';
            highlight();
            return;
        }
        level = Math.min(2, next);
        sheet.dataset.level = String(level);
        body.hidden = actions.hidden = level === 0;
        related.hidden = article.hidden = level !== 2;
        chapters.hidden = level !== 2 || !chapters.childElementCount;
        choose(0);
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
        lastMonth = -1;
        journey = undefined;
        earth.hidden = true;
        title.textContent = name(id);
        subtitle.textContent = copy.subtitle;
        sheet.style.setProperty('--guide-color', entry.accent ?? 'var(--accent)');
        intro.replaceChildren();
        let rest = copy.intro;
        for (const [i, word] of (copy.highlights ?? []).entries()) {
            const index = rest.indexOf(word);
            if (index < 0)
                continue;
            intro.append(rest.slice(0, index));
            add(intro, 'em', word, 'tone-' + i);
            rest = rest.slice(index + word.length);
        }
        intro.append(rest);
        guide.hidden = !entry.guide || options.showGuide === false;
        highlight();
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
        chapters.replaceChildren();
        related.replaceChildren();
        if (options.showStories !== false && copy.stories && copy.stories.length > 1 && copy.poem) {
            const labels = zh ? ['观测', '神话', '各地星空', '诗词'] : ['Sky', 'Myths', 'Cultures', 'Poetry'];
            labels.forEach((label, i) => { add(chapters, 'button', label).onclick = () => choose(i); });
        }
        if (entry.lightMonths && options.showLightTravel !== false) {
            if (!chapters.childElementCount)
                add(chapters, 'button', zh ? '观测' : 'Sky').onclick = () => choose(0);
            const button = add(chapters, 'button', zh ? '那年' : 'Earth');
            button.onclick = () => choose(4);
            button.dataset.chapter = '4';
        }
        article.replaceChildren();
        for (const [heading, text] of copy.sections) {
            add(article, 'h3', heading);
            add(article, 'p', text);
        }
        if (options.showRelated !== false && entries[entry.related]) {
            const link = add(related, 'button', (zh ? '继续寻星  ·  ' : 'Explore  ·  ') + name(entry.related) + '  →');
            link.onclick = () => go(entry.related);
        }
        sheet.hidden = false;
        resize(1);
    }
    function drawGuide(ctx, points) {
        if (!active)
            return;
        const nodes = active.ids.map(id => points.get(id));
        if (!nodes.every(p => p !== undefined)) {
            hint.hidden = false;
            return;
        }
        hint.hidden = true;
        ctx.save();
        ctx.strokeStyle = entries[current].accent ?? '#aee8ff';
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 6;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(active.closed ? [5, 5] : []);
        ctx.beginPath();
        for (const p of nodes)
            ctx.lineTo(p.x, p.y);
        if (active.closed)
            ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
        const gap = Math.hypot(nodes[1].x - nodes[0].x, nodes[1].y - nodes[0].y);
        const radius = active.closed ? 10 : Math.max(3, Math.min(9, gap * .38));
        for (const p of nodes) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }
    return { show, drawGuide, has: (id) => !!entries[id], get current() { return current; },
        get inset() { return !sheet.hidden && level === 1 ? sheet.offsetHeight : 0; },
        update(d, located, ms) {
            updateJourney(ms);
            if (observation.hidden)
                return;
            observation.textContent = !located ? (zh ? '设置观测地点后可查看方位' : 'Set location for local coordinates') :
                (d.alt < 0 ? (zh ? '地平线下' : 'Below horizon') : (zh ? '地平线上' : 'Above horizon')) +
                    (zh ? '   ·   高度 ' : '   ·   Alt ') + d.alt.toFixed(1) + '°' + (zh ? '   方位 ' : '   Az ') + d.az.toFixed(1) + '°';
        } };
}
