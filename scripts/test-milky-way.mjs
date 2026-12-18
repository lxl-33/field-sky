// Run with Node.js and FFmpeg. No download or EXR source is needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const path=fileURLToPath(new URL('../web/assets/sky/milky-way.webp',import.meta.url))
const webp=readFileSync(path)
assert.equal(webp.readUInt32LE(4),webp.length-8)
const w=4096,h=2048
const rgb=execFileSync('ffmpeg',['-v','error','-i',path,'-f','rawvideo','-pix_fmt','rgb24','-'],
    {maxBuffer:3*w*h+1024})
assert.equal(rgb.length,3*w*h)
const value=(x,y)=>rgb[3*(y*w+x)+1]
function patch(l,b){
    const u=Math.round((.5-l/360)*w),v=Math.round((.5-b/180)*h)
    let sum=0
    for(let y=v-18;y<v+18;y++)for(let x=u-18;x<u+18;x++)sum+=value((x+w)%w,y)
    return sum/(36*36)
}
// The bulge is brighter south of the central dust lane. The Carina arm on
// the right is brighter than the field at the mirrored longitude on the left.
assert.ok(patch(4,-4)>170&&patch(4,-4)>1.5*patch(4,4))
assert.ok(patch(290,0)>2*patch(70,0))
assert.ok(patch(180,0)>5&&patch(0,45)<1&&patch(0,-45)<1)
let seam=0
for(let y=h/2-120;y<h/2+120;y++)seam+=Math.abs(value(0,y)-value(w-1,y))
assert.ok(seam/240<6)
console.log('Milky Way WebP decoding, Galactic orientation, latitude falloff and wrap passed')
