import { isStellar } from './star-model.js';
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
export async function objectDetails(options, zh, name, go, redraw, cards, showModel) {
    let entries = {};
    try {
        if (!options.catalog)
            throw Error('No encyclopedia configured');
        const response = await fetch(options.catalog);
        if (!response.ok)
            throw Error('Object details unavailable');
        entries = await response.json();
    }
    catch (error) {
        if (!cards)
            throw error;
        console.warn('Encyclopedia unavailable', error);
    }
    const lang = zh ? 'zh' : 'en';
    for (const [id, entry] of Object.entries(entries)) {
        const copy = entry[lang];
        if (entry.guide && entry.guide.ids.length < 2)
            throw Error('Invalid guide ' + id);
        if (!copy?.intro || !Array.isArray(copy.sections) || !Array.isArray(copy.facts))
            throw Error('Invalid entry ' + id);
    }
    const has = (id) => Object.hasOwn(entries, id) || !!cards?.has(id);
    const lookup = (id) => Object.hasOwn(entries, id) ? entries[id] : cards.entry(id);
    function relatedIds(entry) {
        if (options.showRelated === false)
            return [];
        const ids = Array.isArray(entry.related) ? entry.related : [entry.related];
        return ids.filter(has);
    }
    function read(id) {
        if (!has(id))
            return null;
        const entry = lookup(id), { subtitle, intro, facts } = entry[lang];
        const guide = options.showGuide !== false && entry.guide;
        return { id, title: name(id), subtitle, intro, facts: facts.map(pair => pair.slice()), related: relatedIds(entry),
            guide: guide ? { name: guide[lang], ids: guide.ids.slice(), closed: !!guide.closed } : undefined };
    }
    function findGuides(query) {
        const normalize = (s) => s.toLowerCase().replace(/[\s'’]/g, '');
        const term = normalize(query), seen = new Set();
        const matches = [];
        if (options.showGuide === false || !term)
            return matches;
        // The same asterism can be reached from several different stars.
        for (const [id, { guide }] of Object.entries(entries)) {
            if (!guide || term !== '*' && ![guide.zh, guide.en].some(text => normalize(text).includes(term)))
                continue;
            const key = guide.ids.slice().sort().join(',');
            if (seen.has(key))
                continue;
            seen.add(key);
            matches.push({ id, zh: guide.zh, en: guide.en });
            if (matches.length === 12)
                break;
        }
        return matches;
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
    function highlightGuide(id) {
        if (id !== current || sheet.hidden || guide.hidden || !has(id) || !entries[id]?.guide)
            return false;
        highlight(entries[id].guide);
        return true;
    }
    const facts = add(overview, 'div', '', 'facts');
    const observation = add(overview, 'div', '', 'observation');
    const article = add(overview, 'article');
    const storyPanel = add(body, 'section', '', 'story-panel');
    const related = add(body, 'div', '', 'related');
    let journey;
    let lastMonth = -1, chapter = 0;
    const monthFormat = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { year: 'numeric', month: 'long' });
    const dayFormat = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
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
            add(storyPanel, 'h3', zh ? '约 ' + when + ' · 星光出发前后' : 'Around ' + when + ' · On Earth');
            if (!journey.nearby.length)
                add(storyPanel, 'p', zh ? '这段时间还没有收录大事记。' : 'No events are stored for these months.');
            for (const event of journey.nearby) {
                const row = add(storyPanel, 'section', '', 'earth-event');
                const [title, text] = event[lang];
                const date = new Date(event.date);
                const sameYear = date.getUTCFullYear() === journey.departure.getFullYear();
                add(row, 'time', sameYear ? dayFormat.format(date) : event.date).dateTime = event.date;
                add(row, 'h3', title);
                add(row, 'p', text);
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
        if (index === 0 && level === 2)
            updateHorizon();
        body.scrollTop = 0;
    }
    const actions = add(sheet, 'footer');
    const center = add(actions, 'button', zh ? '居中观测' : 'Center');
    const model = add(actions, 'button', zh ? '3D 模型' : '3D model', 'open-model');
    model.onclick = () => showModel?.(current);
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
        if (!has(id)) {
            resize(-1);
            return;
        }
        const entry = lookup(id);
        const copy = entry[lang];
        current = id;
        lastMonth = -1;
        journey = undefined;
        earth.hidden = true;
        model.hidden = !showModel || !isStellar(id);
        sheet.classList.toggle('stellar', isStellar(id));
        sheet.classList.toggle('basic-star', !Object.hasOwn(entries, id));
        const label = name(id);
        const longId = label === id && id.startsWith('Gaia ');
        title.textContent = longId ? (copy.subtitle || (zh ? '恒星' : 'Star')) : label;
        subtitle.textContent = longId ? id : copy.subtitle;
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
        if (cards?.has(id)) {
            const group = add(article, 'section', '', 'star-data');
            const curated = Object.hasOwn(entries, id);
            // Append to this card's own node so a late fetch cannot populate a different star.
            cards.measurements(id, curated).then(({ rows, note }) => {
                if (!group.isConnected || !rows.length)
                    return;
                add(group, 'h3', zh ? '星表参数' : 'Stellar parameters');
                const list = add(group, 'dl');
                for (const [label, value] of rows) {
                    add(list, 'dt', label);
                    add(list, 'dd', value);
                }
                if (note)
                    add(group, 'small', note);
            });
        }
        for (const [heading, text] of copy.sections) {
            add(article, 'h3', heading);
            add(article, 'p', text);
        }
        if (cards?.has(id)) {
            if (options.showObservation !== false) {
                add(article, 'h3', zh ? '未来 24 小时 · 几何估算' : 'Next 24 hours · geometric estimate');
                add(article, 'p', '', 'star-horizon');
            }
            if (!Object.hasOwn(entries, id))
                add(article, 'small', entry.source);
        }
        for (const target of relatedIds(entry)) {
            const link = add(related, 'button', (zh ? '继续寻星  ·  ' : 'Explore  ·  ') + name(target) + '  →');
            link.onclick = () => go(target);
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
    let lastObservation;
    function updateHorizon() {
        if (!cards || !lastObservation)
            return;
        const line = article.querySelector('.star-horizon');
        if (!line)
            return;
        const { located, ms } = lastObservation;
        const value = located ? cards.horizon(current, ms) : (zh ? '设置观测地点后可查看升落时间' : 'Set a location to see rise and set times');
        if (line.textContent !== value)
            line.textContent = value;
    }
    return { show, drawGuide, has, get guiding() { return !!active; }, get current() { return current; },
        read, findGuides, highlightGuide,
        get inset() { return !sheet.hidden && level === 1 ? sheet.offsetHeight : 0; },
        update(d, located, ms) {
            updateJourney(ms);
            if (observation.hidden)
                return;
            lastObservation = { ms, located };
            if (level === 2 && chapter === 0)
                updateHorizon();
            observation.textContent = !located ? (zh ? '设置观测地点后可查看方位' : 'Set location for local coordinates') :
                (d.alt < 0 ? (zh ? '地平线下' : 'Below horizon') : (zh ? '地平线上' : 'Above horizon')) +
                    (zh ? '   ·   高度 ' : '   ·   Alt ') + d.alt.toFixed(1) + '°' + (zh ? '   方位 ' : '   Az ') + d.az.toFixed(1) + '°';
        } };
}
