import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registration} from '../../web/assets/js/art.js'
import {localFrame, rad, screenProject} from '../../web/assets/js/sky.js'

const read = path => readFileSync(new URL('../../web/assets/' + path, import.meta.url))
const catalog = JSON.parse(read('catalog.json'))
const {plates} = JSON.parse(read('themes/moonlight/theme.json'))
const stars = new Map(catalog.stars.map(([name, ra, dec]) => [+name.slice(4), [ra, dec]]))
const frame = localFrame({lat:30, lon:120}, Date.UTC(2026,11,12))
assert.equal(plates.length, 89)
assert.equal(new Set(plates.map(p => p.image)).size, plates.length)
assert.deepEqual(new Set(plates.map(p => p.id)), new Set(Object.keys(catalog.groups)))
const parts = new Map()
for (const {id, image, anchors, triangles} of plates) {
    const png = read('themes/moonlight/' + image)
    assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a', image)
    assert.ok(png.readUInt32BE(16) && png.readUInt32BE(20), image)
    const indices = new Set(triangles.flat())
    const hips = new Set()
    const refs = []
    anchors.forEach(([hip,x,y,label], i) => {
        assert.ok(Number.isFinite(x) && Number.isFinite(y), image)
        if (hip) {
            assert.ok(stars.has(hip), image)
            refs.push([hip,x,y,...stars.get(hip)])
        }
        // Two-star figures use an extra HIP only to define the tangent plane.
        if (label === 'registration reference') return assert.ok(!indices.has(i), image)
        assert.ok(indices.has(i), image)
        if (hip) hips.add(hip)
    })
    if (!parts.has(id)) parts.set(id, [])
    parts.get(id).push(hips)
    const {ray} = registration(refs)
    const nodes = anchors.map(([hip,u,v]) => {
        if (hip) return frame(...stars.get(hip))
        const [x,y,z] = ray([u,v])
        return frame(Math.atan2(y,x)/rad, Math.atan2(z,Math.hypot(x,y))/rad)
    })
    for (const tri of triangles) {
        assert.equal(tri.length, 3)
        const [[,x,y],[,u,v],[,s,t]] = tri.map(i => anchors[i])
        assert.ok(Math.abs((u-x)*(t-y)-(v-y)*(s-x)) > 1e-12, image)
    }
    for (const fixed of [true,false]) for (const offset of [0,12,-12]) for (const zoom of [25,50,85]) {
        const view = {...nodes[0], az:nodes[0].az+offset}
        const project = screenProject(view,0,zoom,1080,2400,fixed)
        for (const i of indices) {
            const {x,y,depth} = project(nodes[i])
            assert.ok([x,y,depth].every(Number.isFinite), image)
        }
    }
}
for (const [id,[start,count]] of Object.entries(catalog.groups)) {
    const lines = catalog.lines.slice(start,start+count)
    const pieces = parts.get(id)
    assert.equal(pieces.length, id === 'Ser' ? 2 : 1, id)
    assert.deepEqual(new Set(pieces.flatMap(set => [...set])), new Set(lines.flat()), id)
    for (const [a,b] of lines) assert.ok(pieces.some(set => set.has(a) && set.has(b)), id)
}
console.log(parts.size, 'constellations,', plates.length, 'images,', catalog.lines.length, 'catalog edges verified')
