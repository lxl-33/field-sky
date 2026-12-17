import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {loadConfig} from '../web/assets/js/config.js'
const config=parse(readFileSync(new URL('../web/assets/fieldsky.config.toml',import.meta.url),'utf8'))
globalThis.window={FieldSky:{}}
globalThis.fetch=async()=>({text:async()=>stringify(config)})
assert.deepEqual((await loadConfig()).layout.readout,['target'])
config.layout.readout.push('coordinates')
assert.ok((await loadConfig()).layout.readout.includes('coordinates'))
delete config.guide.readout
const upgraded=await loadConfig()
assert.deepEqual(upgraded.layout.readout,['target'])
assert.ok(upgraded.features.directions.enabled)
