import assert from 'node:assert/strict'
import {loadPlates} from '../web/assets/js/plates.js'
import {localFrame,screenProject} from '../web/assets/js/sky.js'
import {landscape} from '../web/assets/js/landscape.js'

// Check that both projections invert the same rays across north and the poles.
for(const fixed of [true,false])for(const alt of [-89,20,89]){
    const view={az:359.9,alt}
    const project=screenProject(view,0,64,411,923,fixed)
    const {ray}=landscape(view,64,411,923,fixed)
    for(const x of [0,205.5,411])for(const y of [0,461.5,923]){
        const p=project(ray(x,y))
        assert.ok(p.depth>0&&Math.hypot(p.x-x,p.y-y)<1e-8)
    }
}

// Count writes, including assigning the same value to an attribute twice.
let writes=0
const watch=obj=>new Proxy(obj,{set(target,key,value){
    writes++
    return Reflect.set(target,key,value)
}})
const images=[]
const layer=watch({hidden:true,append(image){images.push(image)}})
globalThis.document={createElement:()=>watch({style:watch({}),hasAttribute(key){return key in this}})}
const stars=[['HIP 1',0,0],['HIP 2',12,0],['HIP 3',0,12]]
const anchors=[[1,0,0],[2,1,0],[3,0,1]]
const plates=[{id:'A',image:'a.webp',anchors},{id:'B',image:'b.webp',anchors,triangles:[[0,1,2]]}]
globalThis.fetch=async()=>({json:async()=>({plates})})
const atlas=await loadPlates(layer,{stars},'test/theme.json')
const frame=localFrame({lat:33,lon:116},Date.UTC(2026,11,19))
const center=frame(5,5)
function draw(id,view=center,weight=1){
    const weights=new Map(id?[[id,weight]]:[])
    const args=[weights,frame,screenProject(view,0,64,411,923),view,411,923,64,true]
    atlas.draw(...args)
    writes=0
    atlas.draw(...args)
    assert.equal(writes,0,'a repeated draw must leave the DOM untouched')
}
draw('A')
assert.equal(images[0].src,'test/a.webp')
assert.equal(images[1].src,undefined)
draw('')
assert.ok(layer.hidden)
draw('B',center,.5)
assert.ok(images[0].hidden&&!images[1].hidden&&!layer.hidden)
assert.equal(images[1].style.opacity,'0.5')
draw('B',{az:center.az+165,alt:-center.alt})
assert.ok(images.every(image=>image.hidden))
draw('A')
assert.ok(!images[0].hidden&&images[1].hidden)
console.log('Ray round trips, lazy plate loading, visibility and duplicate DOM writes passed')
