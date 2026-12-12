import { clamp } from './sky.js';
const chinese = [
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
const english = [
    { text: 'Look’d up in perfect silence at the stars.', author: 'Walt Whitman', work: 'When I Heard the Learn’d Astronomer' },
    { text: 'She walks in beauty, like the night\nOf cloudless climes and starry skies;', author: 'Lord Byron', work: 'She Walks in Beauty' },
    { text: 'I have been one acquainted with the night.', author: 'Robert Frost', work: 'Acquainted with the Night' }
];
export function starVerse(options, locale, state) {
    if (!options.enabled)
        return;
    const defaults = locale.startsWith('zh') ? chinese : english;
    const custom = [];
    for (const item of Array.isArray(options.verses) ? options.verses : []) {
        const verse = typeof item === 'string' ? { text: item, author: '', work: '' } : item;
        if (verse && typeof verse.text === 'string' && verse.text.trim() &&
            typeof verse.author === 'string' && typeof verse.work === 'string')
            custom.push(verse);
    }
    const verses = custom.length ? custom : defaults;
    const duration = Number.isFinite(options.durationMs) ? clamp(options.durationMs, 1000, 30000) : 5000;
    const layer = document.getElementById('star-verse');
    let timer;
    function dismiss() {
        clearTimeout(timer);
        layer.hidden = true;
    }
    function show() {
        dismiss();
        if (document.hidden || document.querySelector('dialog[open]'))
            return;
        const other = verses.filter(v => v.text !== state.lastVerse);
        const pool = other.length ? other : verses;
        const line = pool[Math.floor(Math.random() * pool.length)];
        state.lastVerse = line.text;
        const quote = document.createElement('span');
        quote.textContent = line.text;
        layer.replaceChildren(quote);
        if (line.author && line.work) {
            const credit = document.createElement('small');
            credit.textContent = locale.startsWith('zh') ? line.author + '《' + line.work + '》' : line.author + ' · ' + line.work;
            layer.append(credit);
        }
        layer.style.animationDuration = duration + 'ms';
        layer.hidden = false;
        timer = window.setTimeout(dismiss, duration);
    }
    document.addEventListener('visibilitychange', show);
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', dismiss, true);
    show();
}
