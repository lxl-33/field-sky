import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constellationMap} from '../web/assets/js/boundaries.js'
import {transitions} from '../web/assets/js/fade.js'
import {localFrame,screenProject} from '../web/assets/js/sky.js'

globalThis.fetch=async file=>({json:async()=>JSON.parse(readFileSync(new URL('../web/assets/'+file,import.meta.url)))})
const regions=await constellationMap('zh')
const calls=[]
let measures=0
const ctx={
    save(){},restore(){},setLineDash(){},beginPath(){},stroke(){},fillText(){},strokeText(){},
    measureText(name){measures++;return {width:14*name.length}},
    moveTo(x,y){calls.push(['move',x,y])},
    lineTo(x,y){calls.push(['line',x,y])}
}
const on=(_,visible)=>Number(visible)
for(const fixed of [true,false])for(const alt of [-89,25,89]){
    const frame=localFrame({lat:32,lon:120},Date.UTC(2026,5,21,15))
    const project=screenProject({az:359.8,alt},23,64,411,923,fixed)
    let rotations=0
    regions.draw(ctx,(a,d)=>{rotations++;return frame(a,d)},project,300,on,true)
    assert.equal(rotations,3)
    const fast=calls.splice(0)
    // An ordinary function without the precomputed basis takes the scalar path.
    regions.draw(ctx,frame,p=>project(p),300,on,true)
    assert.equal(calls.length,fast.length)
    assert.ok(calls.length>6489)
    for(const [i,[action,x,y]] of calls.entries()){
        const [op,u,v]=fast[i]
        assert.equal(op,action)
        assert.ok(Math.hypot(x-u,y-v)<.0001)
    }
    calls.length=0
    regions.drawNames(ctx,frame,project,411,923,[],true,on)
}
assert.equal(measures,regions.labels.length)

// Start a fade, reverse it and wait for the hidden boundary layer to go idle.
const frame=localFrame({lat:31,lon:120},Date.UTC(2026,5,21,15))
const project=screenProject(frame(85,-5),0,64,411,923)
const fade=transitions(100)
function draw(t,visible){
    fade.begin(t)
    calls.length=0
    regions.draw(ctx,frame,project,300,fade.opacity,false,visible?new Set(['Ori']):undefined)
    return calls.length?ctx.globalAlpha:0
}
assert.equal(draw(0,true),0)
assert.equal(draw(50,true),.5)
assert.equal(draw(75,false),.15625)
assert.equal(draw(100,true),.5)
assert.equal(draw(160,false),0)
assert.equal(fade.active(),false)
regions.draw(ctx,frame,project,300,()=>assert.fail('idle boundary transition'),false)
console.log('Scalar and vector boundary projections agree across both poles, label widths cached, fade reversals and idle layer passed')
