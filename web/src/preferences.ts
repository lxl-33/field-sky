import type {Config} from './config.js'
import {clamp,validSite} from './sky.js'

export type IconSettings={visible?:boolean,xPercent?:number,yPercent?:number,bottomOffsetPx?:number}
export type Icons=Partial<Record<'tools'|'graphics'|'search'|'follow'|'speed'|'aiChat',IconSettings>>

// The previous state export is also the interchange format for ./dev state.
export function importPreferences(c:Config,s:Record<string,unknown>){
    for(const key of ['azimuth','altitude','fov'] as const){
        const value=s[key]
        if(typeof value==='number'&&Number.isFinite(value))c.view[key]=value
    }
    c.view.fov=clamp(c.view.fov,c.view.minFov,c.view.maxFov)
    for(const [key,range] of [['skyBrightness',c.brightness],['limitingMagnitude',c.magnitude]] as const){
        const value=s[key]
        if(typeof value==='number'&&Number.isFinite(value))range.value=clamp(value,range.min,range.max)
    }
    for(const [key,id] of [['lines','lines'],['centerLines','centerLines'],['night','night'],['constellationArt','art'],['centerArt','centerArt'],['boundaries','boundaries'],['centerBoundaries','centerBoundaries'],['constellationNames','constellationNames'],['centerNames','centerNames']]){
        const value=s[key]
        if(c.features[id]&&typeof value==='boolean')c.features[id].initial=value
    }
    if(validSite(s.observer as Config['observer']))c.observer=s.observer as Config['observer']
    c.state??={}
    for(const key of ['openMenu','following','offsetMinutes','selected','query','panel','time-panel','limit-panel']){
        if(s[key]!==undefined)c.state[key]=s[key]
    }
    c.layout.icons??={}
    for(const id of ['tools','graphics','search','follow','speed','aiChat'] as const){
        const pos=s[id+'-menu-position'] as {x:number,y:number}|undefined
        if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y)){
            const icon=c.layout.icons[id]??={visible:true,bottomOffsetPx:{graphics:0,tools:52,follow:104,search:156,speed:208,aiChat:72}[id]}
            icon.xPercent=clamp(pos.x,0,1)*100
            icon.yPercent=clamp(pos.y,0,1)*100
        }
    }
}
