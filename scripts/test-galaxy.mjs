import assert from 'node:assert/strict'
import {localFrame} from '../web/assets/js/sky.js'
import {landscape} from '../web/assets/js/landscape.js'
import {galacticAxes} from '../web/assets/js/galaxy.js'

for(const lat of [-60,0,35,89]){
    const frame=localFrame({lat,lon:115},Date.UTC(2026,5,21))
    const axes=galacticAxes(frame)
    for(const a of axes)for(const b of axes){
        const dot=a.reduce((sum,k,i)=>sum+k*b[i],0)
        assert.ok(Math.abs(dot-Number(a===b))<.00002)
    }
    for(const fixed of [true,false]){
        const centre=frame(266.405,-28.9362)
        const ray=landscape(centre,64,390,820,fixed).ray(195,410)
        assert.ok(Math.abs(centre.alt-ray.alt)<1e-8&&Math.abs(centre.az-ray.az)<1e-8)
    }
}
