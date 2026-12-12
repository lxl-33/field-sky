import {clamp} from './sky.js'

export type VerseOptions={enabled:boolean,durationMs?:number,verses?:string[]}

const chinese=[
    '这束光出发时，人类还没有名字。',
    '我只抬了一下头，就看见了几千年前。',
    '一颗星死去很久以后，才第一次被人看见。',
    '月球上，至今没有一场雨抹去那行脚印。',
    '一颗恒星的遗骸，正随我的心跳流遍全身。',
    '把地球缩成一粒尘埃，所有的故乡都在上面。',
    '今夜，几十亿年的黑暗，裂开了一道光。',
    '有些星光还在赶来。等它抵达，海已成山。',
    '如果宇宙只有我们，谁在我们睡着时仰望它？',
    '我合上眼，几千颗太阳同时熄灭。',
    '我们给星星取了名字。它们叫我们什么？',
    '宇宙用了一百多亿年，长出一双仰望它的眼睛。'
]
const english=[
    'When this light set out, our species had no name.',
    'One tilt of my head, and I see thousands of years into the past.',
    'A star can die before anyone sees it shine.',
    'On the Moon, no rain has ever washed those footprints away.',
    'The iron in my blood was forged in a star.',
    'Shrink Earth to a speck. Every home is still there.',
    'Tonight a seam of light splits a billion years of dark.',
    'Some light is still on its way. Mountains may rise from the sea before it arrives.',
    'If we are alone, who will keep watch when we sleep?',
    'I close my eyes. A thousand suns go out at once.',
    'We named the stars. What do they call us?',
    'It took the universe billions of years to grow eyes that could look back.'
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
