import {clamp} from './sky.js'

export type VerseOptions={enabled:boolean,durationMs?:number,verses?:string[]}

const chinese=[
    '山那边的月亮，也照着我来时的路。',
    '我在栏杆上，等一颗星越过屋脊。',
    '夜深了，银河还在河里流。',
    '星光走了很远，才落在今晚的窗台。',
    '月亮升起来，山也有了背影。',
    '我把灯关了，窗外多出一座星城。',
    '风吹过旷野，北斗盛着一勺夜色。',
    '那颗星出发时，脚下的树还没有年轮。',
    '月光穿过树叶，落了一地小小的月亮。',
    '宇宙很静，听得见身旁的草在响。'
]
const english=[
    'The moon beyond the hills lights the road I took here.',
    'I lean on the rail and wait for a star to clear the rooftops.',
    'Long past midnight, the Milky Way still runs through the river.',
    'Starlight came a long way to reach this windowsill.',
    'The moon rises and the mountains find their shadows.',
    'I turn off the light. A city of stars appears.',
    'The Dipper holds a spoonful of night.',
    'When that light set out, these trees had no rings.',
    'Through the leaves, the moon falls in little pieces.',
    'The universe is quiet enough to hear the grass.'
]

export function starVerse(options:VerseOptions,locale:string,state:Record<string,unknown>){
    if(!options.enabled)return
    const defaults=locale.startsWith('zh')?chinese:english
    const custom=Array.isArray(options.verses)?options.verses.filter(v=>typeof v==='string'&&v.trim()):[]
    const verses=custom.length?custom:defaults
    const duration=Number.isFinite(options.durationMs)?clamp(options.durationMs!,1000,30000):5000
    const layer=document.getElementById('star-verse')!
    let timer:number
    function dismiss(){
        clearTimeout(timer)
        layer.hidden=true
    }
    function show(){
        dismiss()
        if(document.hidden||document.querySelector('dialog[open]'))return
        const other=verses.filter(v=>v!==state.lastVerse)
        const pool=other.length?other:verses
        const line=pool[Math.floor(Math.random()*pool.length)]
        state.lastVerse=line
        layer.textContent=line
        layer.style.animationDuration=duration+'ms'
        layer.hidden=false
        timer=window.setTimeout(dismiss,duration)
    }
    document.addEventListener('visibilitychange',show)
    document.addEventListener('pointerdown',dismiss,true)
    document.addEventListener('keydown',dismiss,true)
    show()
}
