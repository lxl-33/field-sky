import type {Catalog} from './sky.js'

export function lineReveal(catalog:Catalog,stepMs=140){
    const duration=Number.isFinite(stepMs)?Math.max(0,Math.min(3000,stepMs)):140
    let current:string|undefined,started=0
    const stars=new Set<string>()
    return (id:string|undefined,now:number)=>{
        const [start,count]=id?catalog.groups[id]??[0,0]:[0,catalog.lines.length]
        if(current!==id){
            current=id
            started=now
            stars.clear()
            if(id)for(let i=start;i<start+count;i++){
                const [a,b]=catalog.lines[i]
                stars.add('HIP '+a)
                stars.add('HIP '+b)
            }
        }
        const progress=id&&duration?Math.min(count,Math.max(0,now-started)/duration):count
        return {start,end:start+Math.ceil(progress),fraction:progress%1||1,active:progress<count,stars:id?stars:undefined}
    }
}
