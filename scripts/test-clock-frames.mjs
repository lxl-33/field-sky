import assert from 'node:assert/strict'
import {observationClock} from '../web/assets/js/clock.js'

// Use the shipping clock with its panel closed. Only the display timestamps
// are simulated. As in app.ts, elapsed is measured since the last update.
globalThis.document={querySelectorAll:()=>[],getElementById:()=>({hidden:true,addEventListener(){}})}
globalThis.matchMedia=()=>({matches:false})
const options={hoursEachSide:1,stepMinutes:1,firstYear:1800,lastYear:2050}
const clock=observationClock('zh-CN',options,()=>{})
function frames(hz,rate,seconds=10){
    clock.live()
    clock.setRate(rate)
    const updates=[]
    let last=0
    for(let i=1;i<=hz*seconds;i++){
        // A small periodic jitter on top of WebView's 0.1 ms quantization.
        const t=Math.floor((i*1000/hz+.6*Math.sin(i))*10)/10
        if(!clock.frameDue(t-last))continue
        updates.push(i)
        last=t
    }
    return updates
}
for(const rate of [60,300,-1101,2003]){
    for(const hz of [30,59.94,60,90,120,144]){
        const updates=frames(hz,rate)
        assert.equal(updates.length,Math.floor(Math.min(hz,60)*10),hz+' Hz at '+rate+'×')
        if(hz===120)assert.ok(updates.every((tick,i)=>tick===2*(i+1)))
    }
}
for(const rate of [0,1,-1,5,10,30])assert.equal(frames(60,rate).length,Math.abs(rate)*10)

clock.setRate(300)
assert.equal(clock.frameDue(60000),true)
assert.equal(clock.frameDue(8.3),false) // No catch-up burst on resume.
assert.equal(clock.frameDue(16.6),true)
assert.equal(clock.frameDue(22.2),true)
clock.setRate(-300)
assert.equal(clock.frameDue(11.1),false) // A rate change resets the phase.
assert.equal(clock.frameDue(16.6),true)
console.log('Clock cadence passed for forward, reverse, pause and resume on 30–144 Hz displays')
