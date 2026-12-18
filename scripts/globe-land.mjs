// Produce small latitude strips for the site globe from public domain Natural Earth land.
// node scripts/globe-land.mjs ne_110m_land.geojson
// https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
import {readFileSync,writeFileSync} from 'node:fs'

const land=JSON.parse(readFileSync(process.argv[2],'utf8'))
const rings=land.features.flatMap(f=>f.geometry.coordinates)
const strips=[]
for(let lat=-89;lat<90;lat+=2){
    const ends=[]
    for(const ring of rings){
        for(let i=1;i<ring.length;i++){
            const [a,y]=ring[i-1],[b,z]=ring[i]
            if((y>lat)!==(z>lat))ends.push(Math.round(a+(b-a)*(lat-y)/(z-y)))
        }
    }
    strips.push(ends.sort((a,b)=>a-b))
}
writeFileSync('web/assets/land.json',JSON.stringify(strips)+'\n')
