import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {groupReveal,lineReveal} from '../web/assets/js/line-reveal.js'
import {parse} from '../web/assets/js/vendor/smol-toml/index.js'
import {importPreferences} from '../web/assets/js/preferences.js'

const asset=name=>readFileSync(new URL('../web/assets/'+name,import.meta.url),'utf8')
const catalog=JSON.parse(asset('catalog.json'))
const config=parse(asset('fieldsky.config.toml'))
const step=config.features.centerLines.stepMs
assert.equal(config.features.centerLines.initial,true)
assert.equal(config.features.lines.initial,false)
assert.ok(step>0)
const cap=config.features.centerLines.maxDurationMs
const reveal=lineReveal(catalog,step,cap)
const canonical=edges=>edges.map(([a,b])=>[Math.min(a,b),Math.max(a,b)].join(':')).sort()
let now=0,total=0,longest=0
for(const [id,[start,count]] of Object.entries(catalog.groups)){
    const first=reveal(id,now)
    const edges=catalog.lines.slice(start,start+count)
    assert.equal(first.progress,0)
    assert.deepEqual(first.stars,new Set(edges.flat().map(n=>'HIP '+n)))
    assert.deepEqual(canonical(first.layers.flat()),canonical(edges),id)
    const duration=Math.min(cap,first.layers.length*step)
    longest=Math.max(duration,longest)
    for(let i=0;i<first.layers.length;i++){
        const frame=reveal(id,now+(i+.5)*duration/first.layers.length)
        assert.ok(frame.active&&Math.abs(frame.progress-i-.5)<1e-8)
        assert.ok(frame.layers[i].length)
    }
    now+=duration
    const done=reveal(id,now)
    assert.equal(done.progress,first.layers.length)
    assert.equal(done.active,false)
    assert.deepEqual(reveal(id,now+=1000),done)
    total+=count
}
assert.equal(total,catalog.lines.length)
assert.equal(longest,cap)
const all=reveal(undefined,now)
assert.deepEqual(all.layers,[catalog.lines])
assert.equal(all.active,false)
assert.equal(reveal('Cyg',now).progress,0)
assert.equal(lineReveal(catalog,0)('Cyg',now).active,false)
assert.equal(lineReveal(catalog,step,0)('Cyg',now).active,false)
assert.equal(reveal('unknown',now).progress,0)
// Reversed edges, branches, a cycle and a detached pair start from their own centers.
const graph={groups:{test:[0,7]},lines:[[2,1],[1,3],[4,1],[2,3],[5,4],[6,3],[7,8]]}
const sample=lineReveal(graph)('test',0)
assert.deepEqual(sample.layers,[[[1,2],[1,3],[1,4],[7,8]],[[2,3],[4,5],[3,6]]])
assert.equal(reveal('Cyg',now).progress,0)
console.log('Longest reveal:',longest,'ms')
importPreferences(config,{lines:true,centerLines:false})
assert.equal(config.features.centerLines.initial,false)
assert.equal(config.features.lines.initial,true)
console.log(Object.keys(catalog.groups).length,'constellations,',total,'segments passed')

const groups=groupReveal(catalog,step,cap)
const pair=new Set(['Ori','Mon'])
assert.deepEqual(groups(pair,0).map(g=>g.progress),[0,0])
const triple=groups(new Set(['Mon','Ori','CMi']),cap)
assert.deepEqual(triple.map(g=>g.active),[false,false,true])
assert.equal(triple[2].progress,0)
assert.equal(groups(new Set(['CMi']),cap+50).length,1)
assert.equal(groups(pair,cap+100)[0].progress,0)
assert.deepEqual(groups(undefined,cap+200),[all])
