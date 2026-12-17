import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from '../web/assets/js/vendor/smol-toml/index.js'
const read=name=>readFileSync(new URL('../web/assets/'+name,import.meta.url),'utf8')
const options=parse(read('fieldsky.config.toml')).features.starVerse
const entries=JSON.parse(read(options.library)), picks=JSON.parse(read(options.selection))
const ids=new Set(entries.map(v=>v.id))
assert.equal(entries.length,ids.size)
assert.equal(new Set(entries.map(v=>v.text)).size,entries.length)
for(const v of entries){
    assert.ok(v.full.includes(v.text)&&v.author&&v.work&&v.comment&&v.context,v.id)
    if(v.style==='western')assert.ok(v.zh)
}
assert.ok(picks===null||picks.length&&picks.every(id=>ids.has(id)))
console.log(entries.length,'verses validated')
