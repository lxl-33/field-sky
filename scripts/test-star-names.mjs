import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {attachNames,traditionalNames} from '../web/assets/js/star-names.js'
import {search} from '../web/assets/js/sky.js'
const read=file=>JSON.parse(readFileSync('web/assets/'+file))
const names=read('sky/chinese.json')
const {stars}=read('catalog.json')
assert.equal(Object.keys(names.bright).length,2489)
const dim=attachNames(stars,names)
assert.equal(dim.length,570)
const all=stars.concat(dim)
assert.equal(new Set(all.map(s=>s[0])).size,all.length)
for(const [query,id,zh] of [
    ['河鼓二','HIP 97649','牛郎星'],['Altair','HIP 97649','牛郎星'],
    ['北斗五','HIP 62956','玉衡'],['勾陈一','HIP 11767','北极星'],
    ['司怪四','HIP 27913','司怪四'],['大火','HIP 80763','心宿二'],
    ['HIP36982','Gaia 5212973747583246720','小斗九']
]){
    const first=search(all,query)[0]
    assert.equal(first[0],id,query)
    assert.equal(first[4],zh)
}
assert.equal(new Set(dim.map(s=>s[8])).size,dim.length)
assert.deepEqual(await traditionalNames(stars,''),[])
assert.throws(()=>attachNames(stars,{}))
console.log('Chinese names, system aliases and 64-bit identifiers passed')
