import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {loadConfig} from '../web/assets/js/config.js'
import {constellationMap} from '../web/assets/js/boundaries.js'
import {search} from '../web/assets/js/sky.js'

const read=file=>readFileSync(new URL('../web/assets/'+file,import.meta.url),'utf8')
const config=parse(read('fieldsky.config.toml'))
const entries=JSON.parse(read(config.features.objectDetails.catalog))
const {stars}=JSON.parse(read('catalog.json'))
globalThis.window={FieldSky:{}}
globalThis.fetch=async file=>({json:async()=>JSON.parse(read(file)),text:async()=>stringify(config)})
const {labels}=await constellationMap('zh-Hans')
const patterns=labels.filter(l=>entries[l.id]).map(l=>[l.id,...l.point,0,l.cn,l.en])
for(const [q,id] of [['猎户座','Ori'],['Orion','Ori'],['Sirius','HIP 32349'],['天狼星','HIP 32349']]){
    assert.equal(search([...patterns,...stars],q)[0][0],id)
    const entry=entries[id]
    assert.ok(entries[entry.related])
    assert.match(entry.accent,/^#[0-9a-f]{6}$/i)
    assert.equal(new Set(entry.guide.ids).size,3)
    for(const hip of entry.guide.ids)assert.ok(stars.some(s=>s[0]===hip))
    if(entry.image)assert.ok(read(entry.image).length)
    for(const lang of ['zh','en']){
        assert.ok(entry[lang].intro)
        for(const word of entry[lang].highlights)assert.ok(entry[lang].intro.includes(word))
        assert.equal(entry[lang].facts.length,3)
        assert.ok(entry[lang].sections.length)
        const {stories,poem}=entry[lang]
        assert.ok(stories.length>=3&&poem.quote)
        for(const story of [...stories,poem])assert.ok(story.credit&&story.title&&story.body)
    }
}
delete config.features.objectDetails
assert.equal((await loadConfig()).features.objectDetails,undefined)
delete config.guide.objectDetails
assert.equal((await loadConfig()).features.objectDetails.enabled,true)
console.log('Object details catalog, search and configuration passed')
