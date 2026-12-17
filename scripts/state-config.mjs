// Translate legacy ./dev state commands without maintaining a second state file.
import {readFileSync} from 'node:fs'
import {parse,stringify} from '../web/assets/js/vendor/smol-toml/index.js'
import {importPreferences} from '../web/assets/js/preferences.js'

const {config,update}=JSON.parse(readFileSync(0,'utf8'))
const c=parse(config)
if(update!==undefined){
    importPreferences(c,parse(update))
    process.stdout.write(stringify(c))
}else{
    const s={version:1,...c.state,...Object.fromEntries(['azimuth','altitude','fov'].map(k=>[k,c.view[k]])),
        skyBrightness:c.brightness.value,limitingMagnitude:c.magnitude.value,observer:c.observer,
        boundaries:c.features.boundaries?.initial,centerBoundaries:c.features.centerBoundaries?.initial,
        constellationNames:c.features.constellationNames?.initial,centerNames:c.features.centerNames?.initial,
        lines:c.features.lines?.initial,centerLines:c.features.centerLines?.initial,night:c.features.night?.initial,constellationArt:c.features.art?.initial}
    for(const id of ['tools','graphics','search','follow','speed']){
        const icon=c.layout.icons?.[id]
        if(Number.isFinite(icon?.xPercent)&&Number.isFinite(icon?.yPercent))
            s[id+'-menu-position']={x:icon.xPercent/100,y:icon.yPercent/100}
    }
    process.stdout.write(stringify(s))
}
