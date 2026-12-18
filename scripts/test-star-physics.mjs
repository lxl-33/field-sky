import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {physicsIndex,stellarParameters} from '../web/assets/js/star-physics.js'
const file=name=>readFileSync('web/assets/'+name)
const src=file('sky/physics.bin')
const view=src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength)
const lookup=physicsIndex(view)
assert.throws(()=>physicsIndex(view.slice(0,-1)))
assert.equal(lookup('HIP 32349').lightYears,8.6)
assert.equal(lookup('HIP 27989').lightYears,null)
assert.equal(lookup('HIP 24436').spectrum,'B8Ia')
assert.equal(lookup('HIP 61941').temperature,6740)
assert.equal(lookup('HIP 61941').model,true)
assert.equal(lookup('Gaia 2965695877329800960').lightYears,2360)
for(const id of ['Gaia 32349','FS 32349','Sun','HIP 1','constructor'])assert.equal(lookup(id),undefined)
const ids=JSON.parse(file('catalog.json')).stars.map(s=>s[0])
const bin=file('sky/faint.bin')
let p=4
for(let t=0;t<648;t++){
    const n=bin.readUInt16LE(p)
    p+=2
    for(let j=0;j<n;j++,p+=14)ids.push('Gaia '+bin.readBigUInt64LE(p+6))
}
const all=ids.map(lookup)
assert.equal(all.length,129925)
assert.ok(all.every(Boolean))
assert.equal(all.filter(s=>s.temperature).length,77725)
assert.equal(all.filter(s=>s.spectrum).length,80342)
assert.equal(all.filter(s=>s.lightYears).length,127574)
assert.equal(all.filter(s=>s.model).length,67979)
let calls=0
globalThis.fetch=async()=>{calls++;return {ok:true,arrayBuffer:async()=>view}}
const load=stellarParameters('physics.bin')
assert.equal(await stellarParameters('')('HIP 24436'),undefined)
assert.equal(calls,0)
await Promise.all(ids.slice(0,8).map(load))
assert.equal(calls,1)
console.log('129925 exact IDs verified, including spectral types, distances and Gaia temperatures')
