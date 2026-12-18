import type {Star} from './sky.js'

type Names={bright:Record<string,string[]>,faint:Star[]}
export function attachNames(stars:Star[],names:Names){
    if(!names.bright||!Array.isArray(names.faint)||!names.faint.every(s=>
        Array.isArray(s)&&/^Gaia \d+$/.test(s[0])&&s[3]>6&&typeof s[4]==='string'&&Array.isArray(s[7])))throw Error('Invalid name index')
    for(const s of stars){
        const labels=names.bright[s[0]]
        if(!Array.isArray(labels)||!labels.length||!labels.every(n=>typeof n==='string'))continue
        s[4]||=labels[0]
        s[7]=labels.filter(n=>n!==s[4])
    }
    return names.faint
}
export async function traditionalNames(stars:Star[],file:string){
    if(!file)return []
    try{
        const response=await fetch(file)
        if(!response.ok)throw Error(file)
        return attachNames(stars,await response.json())
    }catch(error){
        console.warn('Chinese star names unavailable',error)
        return []
    }
}
