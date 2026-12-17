import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lineReveal} from '../web/assets/js/line-reveal.js'
import {parse} from '../web/assets/js/vendor/smol-toml/index.js'
import {importPreferences} from '../web/assets/js/preferences.js'

const asset=name=>readFileSync(new URL('../web/assets/'+name,import.meta.url),'utf8')
const catalog=JSON.parse(asset('catalog.json'))
const config=parse(asset('fieldsky.config.toml'))
const step=config.features.centerLines.stepMs
assert.equal(config.features.centerLines.initial,true)
assert.equal(config.features.lines.initial,false)
assert.ok(step>0)
const reveal=lineReveal(catalog,step)
let now=0,total=0
for(const [id,[start,count]] of Object.entries(catalog.groups)){
    const first=reveal(id,now)
    assert.equal(first.start,start)
    assert.equal(first.end,start)
    assert.deepEqual(first.stars,new Set(catalog.lines.slice(start,start+count).flat().map(n=>'HIP '+n)))
    for(let i=0;i<count;i++){
        const frame=reveal(id,now+(i+.5)*step)
        assert.equal(frame.active,true)
        assert.equal(frame.end,start+i+1)
        assert.equal(frame.fraction,.5)
    }
    now+=count*step
    const done=reveal(id,now)
    assert.equal(done.end,start+count)
    assert.equal(done.fraction,1)
    assert.equal(done.active,false)
    assert.deepEqual(reveal(id,now+=1000),done)
    total+=count
}
assert.equal(total,catalog.lines.length)
const all=reveal(undefined,now)
assert.equal(all.start,0)
assert.equal(all.end,total)
assert.equal(all.active,false)
assert.equal(reveal('Cyg',now).end,catalog.groups.Cyg[0])
assert.equal(lineReveal(catalog,0)('Cyg',now).end,catalog.groups.Cyg.reduce((a,b)=>a+b))
assert.equal(reveal('unknown',now).end,0)
importPreferences(config,{lines:true,centerLines:false})
assert.equal(config.features.centerLines.initial,false)
assert.equal(config.features.lines.initial,true)
console.log(Object.keys(catalog.groups).length,'constellations,',total,'segments passed')
