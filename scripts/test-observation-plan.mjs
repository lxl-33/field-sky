import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {observationPlan} from '../web/assets/js/observation-plan.js'
import {localFrame} from '../web/assets/js/sky.js'
import {solarDirections} from '../web/assets/js/solar.js'

const {stars}=JSON.parse(readFileSync(new URL('../web/assets/catalog.json',import.meta.url)))
const fomalhaut=stars.find(s=>s[0]==='HIP 113368')
const polaris=stars.find(s=>s[0]==='HIP 11767')
const site={lat:31,lon:121}, winter=Date.parse('2026-12-19T00:00:00Z')
const plan=star=>observationPlan(star,site,winter,12)
for(const star of [fomalhaut,['Ori',83,-1,0,'猎户座','Orion'],['Moon',0,0],['Jupiter',0,0]]){
    const p=plan(star)
    const altitude=ms=>(solarDirections(site,ms).get(star[0])??localFrame(site,ms)(star[1],star[2])).alt
    assert.equal(p.estimated,true)
    assert.equal(Date.parse(p.end)-Date.parse(p.start),86400000)
    assert.equal(p.horizon,'crosses')
    assert.equal(p.rises.length,1)
    assert.equal(p.sets.length,1)
    for(const [stamp,sign] of [[p.rises[0],1],[p.sets[0],-1]]){
        const t=Date.parse(stamp)
        assert.ok(altitude(t-10000)*sign<0&&altitude(t+10000)*sign>0)
    }
    assert.ok(p.windows.length)
    for(const w of p.windows){
        const start=Date.parse(w.start),end=Date.parse(w.end),peak=Date.parse(w.highest.time)
        assert.ok(start<=peak&&peak<=end&&start<end)
        assert.ok(Math.abs(altitude(peak)-w.highest.altitude)<.01)
        assert.ok(w.highest.altitude<=p.highest.altitude)
        for(let ms=start+1000;ms<end;ms+=60000){
            assert.ok(solarDirections(site,ms).get('Sun').alt< -12)
            assert.ok(altitude(ms)>0&&altitude(ms)<w.highest.altitude+.01)
        }
    }
}

const dusk=plan(fomalhaut)
assert.ok(dusk.highest.time<dusk.windows[0].start)
assert.equal(dusk.windows[0].highest.time,dusk.windows[0].start)
assert.equal(dusk.windows[0].end,dusk.sets[0])
assert.deepEqual(observationPlan(['Sun',0,0],site,winter,0).windows,[])
const polar={lat:89,lon:0}
const night=observationPlan(polaris,polar,winter,12)
assert.equal(night.horizon,'always_above')
assert.deepEqual(night.windows,[{start:night.start,end:night.end,highest:night.highest}])
assert.deepEqual(observationPlan(polaris,polar,Date.parse('2026-06-21T00:00Z'),12).windows,[])
const hidden=observationPlan(fomalhaut,polar,winter,12)
assert.equal(hidden.horizon,'always_below')
assert.ok(hidden.highest.altitude<0)
assert.deepEqual([hidden.rises,hidden.sets,hidden.windows],[[],[],[]])
const split=observationPlan(polaris,site,winter+16*3600000,12)
assert.equal(split.windows.length,2)
assert.equal(split.windows[0].start,split.start)
assert.equal(split.windows[1].end,split.end)

// Transit exactly at the J2000 epoch. Both crossings fit between grid samples.
const epoch=Date.parse('2000-01-01T12:00Z')
for(const offset of [60000,43110000]){
    const p=observationPlan(['grazing',280.46061837,-29.9999],{lat:60,lon:0},epoch-offset,12)
    assert.ok(Date.parse(p.rises[0])<epoch&&Date.parse(p.sets[0])>epoch)
    // A sidereal day is shorter than the interval. The next transit can be higher.
    assert.equal(p.rises.length,offset===60000?2:1)
    assert.ok(Math.abs(Date.parse(p.highest.time)-epoch-(p.rises.length-1)*86164000)<1000)
}
console.log('24-hour observation windows, moving targets, polar and grazing events passed')
