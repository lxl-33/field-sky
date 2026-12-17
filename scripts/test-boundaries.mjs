import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constellationMap} from '../web/assets/js/boundaries.js'

globalThis.fetch=async file=>({json:async()=>JSON.parse(readFileSync(new URL('../web/assets/'+file,import.meta.url)))})
const regions=await constellationMap('zh')
function edges(all,...ids){
    const result=new Set()
    let first
    const ctx={
        save(){},restore(){},setLineDash(){},beginPath(){},stroke(){},
        moveTo(x,y){first=[x,y]},
        lineTo(x,y){
            const key=JSON.stringify([...first,x,y])
            assert.ok(!result.has(key),'shared edge drawn more than once')
            result.add(key)
            first=[x,y]
        }
    }
    regions.draw(ctx,(x,y)=>({x,y}),p=>({...p,depth:1}),Infinity,(_,enabled)=>Number(enabled),all,new Set(ids))
    return result
}
assert.equal(edges(false).size,0)
const full=edges(true)
const counts=new Map()
for(const {id} of regions.labels){
    const single=edges(false,id)
    assert.ok(single.size>0&&single.size<full.size,id)
    for(const key of single)counts.set(key,(counts.get(key)??0)+1)
}
assert.deepEqual(new Set(counts.keys()),full)
assert.deepEqual(new Set(counts.values()),new Set([2]))
const pair=edges(false,'Ori','Mon')
assert.deepEqual(pair,new Set([...edges(false,'Ori'),...edges(false,'Mon')]))
assert.ok(pair.size<edges(false,'Ori').size+edges(false,'Mon').size)
assert.deepEqual(edges(false,'Gem','CMi','Mon'),new Set(['Gem','CMi','Mon'].flatMap(id=>[...edges(false,id)])))
console.log(regions.labels.length,'regions,',full.size,'segments with two distinct owners, shared borders drawn once')
