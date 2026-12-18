const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')
const {starLens}=require('../web/assets/js/star-model.js')
const lens=starLens(),s=['HIP 24436',0,0,.13,'','',-.03]
const context={save(){},restore(){},fillRect(){},createRadialGradient(){return {addColorStop(){}}}}
let last=0
for(const fov of [64,32,16,8,7,6,5,4]){
    const active=lens.begin(390,844,fov,4,8,.42)
    assert.equal(active,fov<8)
    if(active){
        lens.add(s,195,422)
        lens.draw(context,1)
        const size=lens.radius(s[0])
        assert.ok(size>last)
        last=size
    }
}
assert.ok(Math.abs(2*last/390-.42)<.001)
assert.equal(lens.hit(245,422),s)
assert.equal(lens.hit(290,422),undefined)
assert.equal(lens.begin(390,844,4,4,8,0),false)
assert.equal(lens.hit(195,422),undefined)

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(7000)
        let fixture=readFileSync('web/assets/fieldsky.config.toml','utf8').replace('durationMs = 1200','durationMs = 0')
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:fixture}))
        await page.setViewportSize({width:390,height:844})
        await page.reload()
        const run=await connect(page)
        const gaia='Gaia 2965695877329800960'
        const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        for(const enabled of [true,false]){
            if(!enabled){
                fixture=fixture.replace('[features.starModel]\nenabled = true','[features.starModel]\nenabled = false')
                await page.reload()
                await connect(page)
            }
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_time',{localTime:'2026-12-19T02:00'})
            await run('sky_adjust',{setting:'brightness',value:0})
            await run('sky_search',{query:gaia})
            await page.evaluate(()=>{
                const ctx=document.querySelector('#overlay').getContext('2d')
                const gradient=ctx.createRadialGradient,clear=ctx.clearRect
                ctx.clearRect=function(...args){window.discs=[];return clear.apply(this,args)}
                ctx.createRadialGradient=function(x,y,a,u,v,r){
                    if(Math.hypot(x-195,y-422)<1)window.discs.push(r)
                    return gradient.apply(this,arguments)
                }
            })
            for(const [id,file] of [[gaia,'gaia'],['HIP 24436','rigel'],['HIP 27989','betelgeuse']]){
                const pos=await run('sky_position',{id})
                for(const fov of [8,6,4]){
                    await run('sky_view',{azimuth:pos.azimuth,altitude:pos.altitude,fov})
                    await frames()
                    const sizes=await page.evaluate(()=>window.discs)
                    assert.equal(sizes.length>0,enabled&&fov<8,id+' at '+fov+'°')
                    if(enabled&&fov===4){
                        await page.screenshot({path:'build/star-zoom-'+file+'.png'})
                        assert.ok(!await page.locator('dialog[open]').count())
                        assert.ok(await page.locator('#object-details').isHidden())
                    }
                }
            }
            if(enabled){
                await page.mouse.click(223,422)
                assert.equal((await run('sky_state',{})).state.selected,'HIP 27989')
            }
        }
        assert.deepEqual(errors,[])
        console.log('Automatic star tint: no tap, threshold, cap, colour, Gaia fields, disc hit and opt-out passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
