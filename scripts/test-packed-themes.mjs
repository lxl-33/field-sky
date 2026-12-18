// Run after ./dev build. Compare the original art to the APK, including GIF timing.
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const apk=process.argv[2]??'app/build/outputs/apk/debug/app-debug.apk'
const dir=mkdtempSync(join(tmpdir(),'sky-art-'))
async function pixels(path){
    const hash=createHash('sha256')
    const proc=spawn(process.env.MAGICK??'convert',[path,'-coalesce','-depth','8','rgba:-'],{stdio:['ignore','pipe','inherit']})
    proc.stdout.on('data',chunk=>hash.update(chunk))
    assert.equal((await once(proc,'close'))[0],0,path)
    return hash.digest('hex')
}
function timing(path){
    return execFileSync(process.env.MAGICK??'convert',[path,'-coalesce','-format','%wx%h %T\\n','info:'],{encoding:'utf8'})
}
try{
    execFileSync('unzip',['-q',apk,'assets/themes/*','-d',dir])
    let count=0
    for(const name of ['moonlight','glass']){
        const root='assets/themes/'+name
        const src='web/'+root,dst=join(dir,root)
        const read=p=>JSON.parse(readFileSync(join(p,'theme.json'),'utf8'))
        const original=read(src),packed=read(dst)
        assert.equal(packed.plates.length,original.plates.length)
        for(const [n,plate] of packed.plates.entries()){
            const raw=original.plates[n].image
            const a=join(src,raw),b=join(dst,plate.image)
            if(plate.image!==raw){
                assert.throws(()=>readFileSync(join(dst,raw)),{code:'ENOENT'})
                assert.equal(timing(a),timing(b),raw)
                const [before,after]=await Promise.all([pixels(a),pixels(b)])
                assert.equal(before,after,raw)
                count++
            }else assert.deepEqual(readFileSync(a),readFileSync(b))
            plate.image=raw
        }
        assert.deepEqual(packed,original)
    }
    console.log(count,'lossless replacements verified, original dimensions, pixels, timing and registration preserved')
}finally{rmSync(dir,{recursive:true,force:true})}
