import { clamp } from './sky.js';
const chinese = [
    { text: '醉后不知天在水，满船清梦压星河。', author: '唐珙', work: '题龙阳县青草湖' },
    { text: '明月皎皎照我床，星汉西流夜未央。', author: '曹丕', work: '燕歌行·其一' },
    { text: '天接云涛连晓雾，星河欲转千帆舞。', author: '李清照', work: '渔家傲·天接云涛连晓雾' },
    { text: '微微风簇浪，散作满河星。', author: '查慎行', work: '舟夜书所见' },
    { text: '夜静水寒鱼不食，满船空载月明归。', author: '德诚', work: '船子和尚偈' },
    { text: '云母屏风烛影深，长河渐落晓星沉。', author: '李商隐', work: '嫦娥' },
    { text: '长沟流月去无声。', author: '陈与义', work: '临江仙·夜登小阁忆洛中旧游' },
    { text: '天上星河转，人间帘幕垂。', author: '李清照', work: '南歌子·天上星河转' },
    { text: '江畔何人初见月，江月何年初照人？', author: '张若虚', work: '春江花月夜' },
    { text: '星垂平野阔，月涌大江流。', author: '杜甫', work: '旅夜书怀' },
    { text: '日月之行，若出其中；星汉灿烂，若出其里。', author: '曹操', work: '观沧海' },
    { text: '今人不见古时月，今月曾经照古人。', author: '李白', work: '把酒问月' },
    { text: '海上生明月，天涯共此时。', author: '张九龄', work: '望月怀远' },
    { text: '危楼高百尺，手可摘星辰。', author: '李白', work: '夜宿山寺' },
    { text: '野旷天低树，江清月近人。', author: '孟浩然', work: '宿建德江' },
    { text: '七八个星天外，两三点雨山前。', author: '辛弃疾', work: '西江月·夜行黄沙道中' },
    { text: '寄蜉蝣于天地，渺沧海之一粟。', author: '苏轼', work: '赤壁赋' },
    { text: '明月松间照，清泉石上流。', author: '王维', work: '山居秋暝' },
    { text: '举杯邀明月，对影成三人。', author: '李白', work: '月下独酌四首·其一' },
    { text: '峨眉山月半轮秋，影入平羌江水流。', author: '李白', work: '峨眉山月歌' }
];
const foreign = [
    { text: 'Look at the stars! look, look up at the skies!', author: 'Gerard Manley Hopkins', work: 'The Starlight Night', zh: '看那些星！看啊，抬头看那片天！' },
    { text: 'The moon has a face like the clock in the hall', author: 'Robert Louis Stevenson', work: 'The Moon', zh: '月亮的脸，像门厅里那座钟的钟面。' },
    { text: '荒海や佐渡によこたふ天河', zh: '海涛汹涌，银河横卧佐渡岛上空。', author: '松尾芭蕉', work: 'おくのほそ道' },
    { text: 'Bright star, would I were stedfast as thou art—', zh: '明亮的星啊，愿我也能像你这般恒久——', author: 'John Keats', work: 'Bright star, would I were stedfast as thou art' },
    { text: 'Dawn had taken in the stars\nAnd left the faint white moon.', zh: '黎明收起了群星，\n只留下一弯淡白的月。', author: 'Sara Teasdale', work: 'Morning Song' },
    { text: 'The moon was a ghostly galleon tossed upon cloudy seas.', zh: '月亮像一艘幽灵巨舰，在云海中颠簸。', author: 'Alfred Noyes', work: 'The Highwayman' },
    { text: 'Look’d up in perfect silence at the stars.', zh: '在一片寂静中，抬头仰望群星。', author: 'Walt Whitman', work: 'When I Heard the Learn’d Astronomer' },
    { text: 'She walks in beauty, like the night\nOf cloudless climes and starry skies;', zh: '她步履生辉，宛如晴朗的夜，\n万里无云，繁星满天；', author: 'Lord Byron', work: 'She Walks in Beauty' },
    { text: 'I have been one acquainted with the night.', zh: '我也曾与黑夜相熟。', author: 'Robert Frost', work: 'Acquainted with the Night' }
];
const astra = [
    '父亲教我认的那七颗星，\n如今由我指给他看。',
    '停电的那一晚，\n整条街的人都找回了银河。',
    '我把望远镜调到最清楚，\n月亮上仍没有那棵树。',
    '井口那么小，\n也容一颗星，落了几千年。',
    '流星划过，\n我们指着同一处黑暗，迟迟不肯放下手。',
    '母亲喊我回家。\n山谷把我的小名，往群星那边又送了一程。',
    '列车驶出隧道，\n车窗里，我的座位空给了月亮。',
    '你说天亮了。\n我这边，月亮刚从电话线下钻出来。',
    '雪停了。屋脊上第一颗星，\n把寂静钉在了那里。',
    '若在月球上写一首乡愁，\n就写地球，今夜又缺了一角。',
    '我合上眼，几千颗太阳同时熄灭。',
    '这束光出发时，人类还没有名字。',
    '我只抬了一下头，就看见了几千年前。',
    '一颗星死去很久以后，才第一次被人看见。',
    '一颗恒星的遗骸，正随我的心跳流遍全身。',
    '把地球缩成一粒尘埃，所有的故乡都在上面。',
    '今夜，几十亿年的黑暗，裂开了一道光。',
    '有些星光还在赶来。等它抵达，海已成山。',
    '如果宇宙只有我们，谁在我们睡着时仰望它？',
    '我们给星星取了名字。它们叫我们什么？',
    '宇宙用了一百多亿年，长出一双仰望它的眼睛。',
    '我在栏杆上，等一颗星越过屋脊。'
].map(text => ({ text, author: 'GPT-6.3-Astra', work: '寻星·星语' }));
function readVerses(items) {
    const result = [];
    for (const item of Array.isArray(items) ? items : []) {
        const verse = typeof item === 'string' ? { text: item, author: '', work: '' } : item;
        if (verse && typeof verse.text === 'string' && verse.text.trim() &&
            typeof verse.author === 'string' && typeof verse.work === 'string')
            result.push(verse);
    }
    return result;
}
function drawVerse(styles, selected, state) {
    const key = (v) => v.text.trim();
    const texts = new Set(selected.flatMap(id => styles.get(id).verses.map(key)));
    const previous = typeof state.lastVerse === 'string' ? [state.lastVerse.trim()] : [];
    const history = (value) => Array.isArray(value) ? value.filter((s) => typeof s === 'string') : previous;
    const seen = new Set(history(state.verseSeen).filter(text => texts.has(text)));
    if (seen.size === texts.size)
        seen.clear();
    // Keep a short rolling exclusion window even when a new round starts.
    const recent = history(state.verseRecent).slice(-8);
    const available = [...texts].filter(text => !seen.has(text));
    const blocked = new Set(recent);
    while (available.every(text => blocked.has(text)))
        blocked.delete(recent.shift());
    const choices = selected.map(id => ({
        id, verses: styles.get(id).verses.filter(v => !seen.has(key(v)) && !blocked.has(key(v)))
    })).filter(group => group.verses.length);
    const group = choices[Math.floor(Math.random() * choices.length)];
    const line = group.verses[Math.floor(Math.random() * group.verses.length)];
    state.verseSeen = [...seen, key(line)];
    state.verseRecent = [...recent, key(line)].slice(-8);
    return { id: group.id, line };
}
export function starVerse(options, locale, state, msg) {
    if (!options.enabled)
        return;
    const styles = new Map([
        ['chinese', { name: msg.chinesePoets, verses: chinese }],
        ['western', { name: msg.foreignPoets, verses: foreign }],
        ['astra', { name: 'GPT-6.3-Astra', verses: astra }]
    ]);
    const custom = readVerses(options.verses ?? []);
    if (custom.length)
        styles.set('custom', { name: msg.customVerse, verses: custom });
    for (const [id, collection] of Object.entries(options.collections ?? {})) {
        if (!id.trim() || styles.has(id) || id === 'custom' || typeof collection?.name !== 'string')
            continue;
        const verses = readVerses(collection.verses);
        if (collection.name.trim() && verses.length)
            styles.set(id, { name: collection.name, verses });
    }
    const fallback = custom.length ? ['custom'] : ['chinese', 'astra'];
    const saved = Array.isArray(options.styles) ? options.styles : options.style ? [options.style] : fallback;
    let selected = Array.from(new Set(saved.filter(id => styles.has(id))));
    if (!selected.length)
        selected = fallback;
    options.styles = selected;
    delete options.style;
    const trigger = document.getElementById('verse-control');
    const dialog = document.querySelector('#verse-picker');
    const choices = document.getElementById('verse-choices');
    const apply = document.querySelector('#verse-apply');
    const inputs = [];
    for (const [id, style] of styles) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = id;
        inputs.push(input);
        label.append(input, style.name);
        choices.append(label);
    }
    function summary() {
        document.getElementById('verse-summary').textContent = selected.length === 1 ?
            styles.get(selected[0]).name : msg.verseCount.replace('{count}', String(selected.length));
    }
    summary();
    trigger.onclick = () => {
        const menu = trigger.closest('details');
        if (menu)
            menu.open = false;
        for (const input of inputs)
            input.checked = selected.includes(input.value);
        apply.disabled = false;
        dialog.showModal();
    };
    choices.onchange = () => { apply.disabled = !inputs.some(input => input.checked); };
    dialog.querySelector('button').onclick = () => dialog.close();
    apply.onclick = () => {
        selected = inputs.filter(input => input.checked).map(input => input.value);
        options.styles = selected;
        summary();
        dialog.close();
        show();
    };
    const layer = document.getElementById('star-verse');
    const distance = Number.isFinite(options.dismissDistancePx) ? clamp(options.dismissDistancePx, 5, 200) : 32;
    const touches = new Map();
    function show() {
        touches.clear();
        if (document.hidden || document.querySelector('dialog[open]'))
            return;
        const { id, line } = drawVerse(styles, selected, state);
        state.lastVerse = line.text;
        const quote = document.createElement('span');
        quote.textContent = line.text;
        layer.replaceChildren(quote);
        if (locale.startsWith('zh') && typeof line.zh === 'string' && line.zh.trim()) {
            const translation = document.createElement('span');
            translation.className = 'verse-translation';
            translation.textContent = line.zh;
            layer.append(translation);
        }
        if (line.author && line.work) {
            const credit = document.createElement('small');
            credit.textContent = id !== 'western' && locale.startsWith('zh') ? line.author + '《' + line.work + '》' : line.author + ' · ' + line.work;
            layer.append(credit);
        }
        layer.hidden = false;
    }
    document.addEventListener('visibilitychange', () => {
        touches.clear();
        if (layer.hidden)
            show();
    });
    document.addEventListener('pointerdown', e => {
        if (!layer.hidden)
            touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }, true);
    function checkDistance(e) {
        const start = touches.get(e.pointerId);
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) >= distance) {
            layer.hidden = true;
            touches.clear();
        }
    }
    document.addEventListener('pointermove', checkDistance, true);
    document.addEventListener('pointerup', e => {
        checkDistance(e);
        touches.delete(e.pointerId);
    }, true);
    document.addEventListener('pointercancel', e => touches.delete(e.pointerId), true);
    show();
}
