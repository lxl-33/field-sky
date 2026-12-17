import assert from 'node:assert/strict'
import {starStyle,starVisibility,starColor} from '../web/assets/js/star-style.js'

for(const contrast of [.5,1.4,2]){
    let previous=starStyle(-2,contrast,.9)
    for(let m=-1.5;m<=6;m+=.25){
        const normal=starStyle(m,contrast), bright=starStyle(m,contrast,.9)
        assert.ok(bright.radius>normal.radius)
        for(const key of ['alpha','glow']){
            assert.ok(bright[key]>=normal[key]&&bright[key]<=1)
        }
        for(const key of ['radius','alpha','glow'])assert.ok(bright[key]<=previous[key])
        previous=bright
    }
}
assert.ok(starStyle(4,1.4,.9).alpha>.75)
assert.equal(starStyle(4,1.4).glow,0)

assert.equal(starVisibility(0,1,true),1)
assert.equal(starVisibility(1,1,false),0)
assert.ok(starVisibility(1,1,true)>.8)
assert.equal(starVisibility(1,0,true),1)
assert.notEqual(starColor('HIP 80763'),starColor('HIP 24436'))
assert.equal(starColor('unknown'),'240,247,255')
