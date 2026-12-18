const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')
const {starLens}=require('../web/assets/js/star-model.js')

const lens=starLens(),a=['HIP 1'],b=['Gaia 2']
function frame(now,stars,complete=true){
    lens.begin(390,844,.42)
    for(const args of stars)lens.add(...args)
    lens.finish(now,complete,true)
}
const one=[[a,44,700]]
frame(0,one)
assert.ok(lens.adjust(.5,100))
frame(101,one)
assert.equal(lens.radius(a[0]),0)
frame(200,one)
assert.equal(lens.radius(a[0]),0)
assert.ok(lens.adjust(.5,201))
frame(202,one)
assert.ok(lens.radius(a[0])>0)
lens.adjust(.01,203)
frame(204,one)
assert.ok(Math.abs(lens.radius(a[0])*2/390-.42)<.001)
assert.equal(lens.hit(65,710),a)
for(const [x,y] of [[0,0],[389,843],[0,420],[389,1],[44,700]]){
    frame(300,[...one,[b,x,y]])
    assert.equal(lens.single,false)
    assert.equal(lens.radius(a[0]),0)
    assert.equal(lens.adjust(.5,1000),false)
}
frame(1100,one)
frame(1300,[[b,44,700]])
lens.adjust(.1,1320)
frame(1330,[[b,44,700]])
assert.equal(lens.radius(b[0]),0)
frame(1400,one,false)
assert.equal(lens.single,false)
frame(1500,[])
assert.equal(lens.single,false)

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(9000)
        let fixture=readFileSync('web/assets/fieldsky.config.toml','utf8').replace('durationMs = 1200','durationMs = 0')
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:fixture}))
        await page.setViewportSize({width:390,height:844})
        const gaia='Gaia 2965695877329800960'
        const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const wheel=async delta=>{
            await page.locator('#sky').evaluate((c,dy)=>c.dispatchEvent(new WheelEvent('wheel',{deltaY:dy})),delta)
            await frames()
        }
        const count=page.locator('#star-count')
        const size=()=>page.evaluate(()=>window.disc)
        async function start(){
            await page.reload()
            const run=await connect(page)
            await run('sky_city',{city:'成都'})
            await run('sky_speed',{rate:0})
            await run('sky_time',{localTime:'2026-12-19T02:00'})
            await run('sky_adjust',{setting:'brightness',value:0})
            await page.evaluate(()=>{
                const ctx=document.querySelector('#overlay').getContext('2d')
                const gradient=ctx.createRadialGradient,clear=ctx.clearRect
                ctx.clearRect=function(...args){window.disc=0;return clear.apply(this,args)}
                ctx.createRadialGradient=function(x,y,a,u,v,r){
                    if(Math.hypot(x-195,y-422)<1)window.disc=r
                    return gradient.apply(this,arguments)
                }
            })
            return run
        }
        const run=await start()
        await run('sky_search',{query:gaia})
        // sky_position rounds to hundredths of a degree, wider than a close pair.
        const {localFrame}=require('../web/assets/js/sky.js')
        const {faintLayer}=require('../web/assets/js/zoom-stars.js')
        const {stars}=require('../web/assets/catalog.json')
        const bytes=readFileSync('web/assets/sky/faint.bin')
        const dim=faintLayer(new Uint8Array(bytes).buffer).find(BigInt(gaia.slice(5)))
        const view=async(id,fov)=>{
            const [,ra,dec]=id===gaia?dim:stars.find(s=>s[0]===id)
            const ms=Date.parse((await run('sky_state',{})).state.time)
            const pos=localFrame({lat:30.5728,lon:104.0668},ms)(ra,dec)
            await run('sky_view',{azimuth:pos.az,altitude:pos.alt,fov})
            await frames()
        }
        // Rigel and its faint companion remain two even inside the same halo.
        await view('HIP 24436',.1)
        assert.match(await count.textContent(),/2 颗/)
        await wheel(-150)
        assert.equal(await size(),0)
        await page.screenshot({path:'build/zoom-double.png'})
        await run('sky_speed',{rate:300})
        await page.waitForTimeout(520)
        assert.match(await count.textContent(),/2 颗/)
        await run('sky_speed',{rate:0})
        for(const [id,file,fov] of [[gaia,'gaia',.15],['HIP 24436','rigel',.001],['HIP 27989','betelgeuse',.15]]){
            await view(id,fov)
            await page.waitForFunction(()=>document.querySelector('#star-count').textContent.includes('可继续放大'))
            assert.equal(await size(),0)
            assert.equal((await run('sky_state',{})).state.selected,null)
            await page.screenshot({path:'build/zoom-single-'+file+'.png'})
            await wheel(-180)
            await page.waitForFunction(()=>window.disc>1)
            const small=await size()
            for(let n=0;n<8;n++)await wheel(-180)
            await page.waitForFunction(()=>window.disc>130)
            assert.ok((await size())>small)
            assert.ok(Math.abs((await run('sky_state',{})).state.fov-fov)<.00001)
            assert.match(await count.textContent(),/已达上限/)
            await page.screenshot({path:'build/star-zoom-'+file+'.png'})
            if(file==='betelgeuse'){
                await page.mouse.click(223,422)
                assert.equal((await run('sky_state',{})).state.selected,id)
            }else{
                for(let n=0;n<8;n++)await wheel(180)
                await page.waitForFunction(()=>!window.disc)
            }
        }
        await page.route('**/sky/faint.bin',r=>r.abort())
        await start()
        await view('HIP 27989',.15)
        await wheel(-150)
        assert.equal(await size(),0)
        assert.match(await count.textContent(),/未就绪/)
        await page.unroute('**/sky/faint.bin')
        fixture=fixture.replace('[features.starModel]\nenabled = true','[features.starModel]\nenabled = false')
        await start()
        await view('HIP 27989',.15)
        await wheel(-150)
        assert.ok(await count.isHidden())
        assert.equal(await size(),0)
        assert.deepEqual(errors,[])
        console.log('Full-screen count, edge/overlapping stars, stable identity, no tap, reverse, cap, offline failure and opt-out passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
