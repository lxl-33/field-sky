import assert from 'node:assert/strict'
import {discRadius,moonLight} from '../web/assets/js/discs.js'
import {screenProject} from '../web/assets/js/sky.js'

assert.equal(discRadius('Venus',64),0)
for(const id of ['Sun','Moon']){
    const r=discRadius(id,64)
    assert.ok(r>=18 && discRadius(id,8)>r)
    assert.ok(discRadius(id,.25)>discRadius(id,1)&&discRadius(id,1)>discRadius(id,8))
    assert.equal(discRadius(id,64,3),2*r)
    assert.equal(discRadius(id,64,NaN),r)
}
const moon={az:0,alt:0}
for(const fixed of [true,false]){
    const project=screenProject(moon,0,64,400,820,fixed)
    const light=(az,alt=0)=>moonLight(moon,{az,alt},project)
    assert.equal(light(0).cosine,1)
    assert.equal(light(180).cosine,-1)
    assert.ok(Math.abs(light(90).cosine)<1e-8)
    assert.equal(light(90).angle,0)
    assert.equal(Math.abs(light(270).angle),Math.PI)
    assert.equal(light(0,45).angle,-Math.PI/2)
}
