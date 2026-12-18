// Convert the linear Gaia DR2 background from NASA SVS #4851. See web/assets/sky/CREDITS.md.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {endianness} from 'node:os'
import assert from 'node:assert/strict'

const src=process.argv[2]
if(!src)throw Error('Usage: node scripts/milky-way.mjs path/to/milkyway_2020_4k_gal.exr')
const exr=readFileSync(src)
assert.equal(createHash('sha256').update(exr).digest('hex'),'fad63b36aa632c691d521cd9d8b828de9d29b4c2784276eec44e54c6cb159a49')
const width=4096,height=2048,n=width*height,mask=width-1
const raw=execFileSync('ffmpeg',['-v','error','-i',src,'-f','rawvideo','-pix_fmt','gbrpf32'+endianness().toLowerCase(),'-'],{maxBuffer:12*n+1024})
assert.equal(raw.length,12*n)
const linear=new Float32Array(raw.buffer,raw.byteOffset,3*n)
const rgb=Buffer.alloc(3*n)
const temp=new Float32Array(n)
const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
// Soften individual faint sources, keeping fine dust structure in the diffuse background.
// Horizontal filtering wraps across the Galactic anticentre.
for(const [channel,plane,balance] of [[0,2,.85],[1,0,1.04],[2,1,1.34]]){
    const a=linear.subarray(plane*n,(plane+1)*n)
    for(let y=0;y<height;y++){
        const row=y*width
        for(let x=0;x<width;x++){
            const i=row+x
            temp[i]=(6*a[i]+4*(a[row+((x-1)&mask)]+a[row+((x+1)&mask)])+
                a[row+((x-2)&mask)]+a[row+((x+2)&mask)])/16
        }
    }
    for(let y=2;y<height-2;y++){
        const latitude=Math.abs((y+.5)/height-.5)*180
        const weight=smooth((28-latitude)/17)
        if(!weight)continue
        for(let i=y*width;i<(y+1)*width;i++){
            const blurred=(6*temp[i]+4*(temp[i-width]+temp[i+width])+temp[i-2*width]+temp[i+2*width])/16
            const flux=(.28*a[i]+.72*blurred)*balance
            // Compress the bright bulge without clipping the dark filaments.
            const tone=clamp(Math.asinh(Math.max(0,flux-.007)*4.8)/Math.asinh(4.8*.91))
            rgb[i*3+channel]=Math.round(255*weight*tone)
        }
    }
}
// The WebP muxer needs a seekable file to populate the length in the RIFF header.
const dest=fileURLToPath(new URL('../web/assets/sky/milky-way.webp',import.meta.url))
execFileSync('ffmpeg',['-v','error','-f','rawvideo','-pixel_format','rgb24','-video_size',width+'x'+height,
    '-i','-','-c:v','libwebp','-quality','94','-compression_level','6','-y',dest],{input:rgb})
