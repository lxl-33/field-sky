import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {search,localFrame} from '../web/assets/js/sky.js'
import {observationPlan} from '../web/assets/js/observation-plan.js'
import {lightJourney} from '../web/assets/js/details.js'

const read=file=>JSON.parse(readFileSync(new URL('../web/assets/'+file,import.meta.url)))
const entries=read('encyclopedia/index.json'),{stars}=read('catalog.json')
const star=id=>stars.find(s=>s[0]===id)
const rigel='HIP 24436',procyon='HIP 37279',sirius='HIP 32349',shoulder='HIP 27989'
const check=(id,mag,related,ids)=>{
    const entry=entries[id],s=star(id)
    assert.equal(s[3],mag)
    for(const q of [id,s[4],s[5]])assert.equal(search(stars,q)[0][0],id)
    assert.ok(entries[related])
    assert.equal(entry.related,related)
    assert.deepEqual(entry.guide.ids,ids)
    assert.ok(ids.every(star)&&ids.includes(id))
    assert.ok(entry.guide.fitFov>0&&entry.guide.fitFov<=110)
    for(const url of [entry.source,...entry.references])assert.equal(new URL(url).protocol,'https:')
    for(const lang of ['zh','en']){
        const copy=entry[lang]
        assert.equal(copy.facts.length,3)
        assert.ok(copy.facts[0][1].includes(String(mag).replace('-','−')))
        assert.ok(copy.sections.length>=2&&copy.stories.length>=3&&copy.poem.quote)
        for(const text of [...copy.stories,copy.poem])assert.ok(text.credit&&text.body.split('\n\n').length>=3)
        assert.equal(/\p{Script=Han}/u.test(JSON.stringify(copy)),lang==='zh')
        let start=0
        for(const text of copy.highlights){
            const index=copy.intro.indexOf(text,start)
            assert.ok(index>=start,text)
            start=index+text.length
        }
    }
}
check(rigel,.13,shoulder,[shoulder,rigel])
check(procyon,.37,sirius,[sirius,procyon,shoulder])
assert.equal(entries[rigel].lightMonths,undefined)
assert.deepEqual(entries[rigel].guide.ids,entries[shoulder].guide.ids)
assert.deepEqual(entries[procyon].guide.ids,entries[sirius].guide.ids)
assert.equal(entries[procyon].guide.closed,true)
const {lightMonths,events}=entries[procyon]
assert.equal(lightMonths,Math.round(3.26156/.2846*12))
const journey=(year,month)=>lightJourney(+new Date(year,month-1,31),lightMonths,events)
assert.deepEqual(journey(2026,12).nearby.map(e=>e.date),['2015-05-23','2015-06-06','2015-06-13','2015-07-14'])
assert.equal(journey(2027,1).departure.getMonth(),6)
assert.equal(journey(2027,1).nearby.length,3)
assert.equal(journey(2020,1).nearby.length,0)
for(const event of events){
    assert.ok(event.credit&&new URL(event.source).protocol==='https:')
    for(const lang of ['zh','en'])assert.ok(event[lang].length===2&&event[lang][1].length<75)
}
const plan=(id,lat,date='2026-12-19')=>observationPlan(star(id),{lat,lon:0},Date.parse(date+'T12:00Z'),12)
for(const lat of [40,-34])assert.equal(plan(procyon,lat).rises[0]<plan(sirius,lat).rises[0],lat===40)
console.log('Winter guides, HIP positions, rising order and Procyon light-time dates passed')
