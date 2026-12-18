const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const config=readFileSync('web/assets/fieldsky.config.toml','utf8')
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        await page.setViewportSize({width:390,height:844})
        let fixture=config
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:fixture}))
        await page.reload()
        const run=await connect(page)
        const state=async()=>(await run('sky_state',{})).state
        assert.equal((await state()).minFov,.25)
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        await run('sky_time',{localTime:'2026-12-19T00:15'})
        await run('sky_center',{id:'HIP 24436'})
        await run('sky_track',{on:true})
        await run('sky_zoom',{fov:1})
        const session=await page.context().newCDPSession(page)
        const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:400,id}))})
        await touch('touchStart',170,220)
        for(const d of [40,65,95,115,130])await touch('touchMove',195-d,195+d)
        await touch('touchEnd')
        assert.equal((await state()).fov,.25)
        assert.equal((await state()).trackingTarget,true)
        assert.equal((await run('sky_zoom',{fov:.24})).error,'invalid_fov')
        await run('sky_zoom',{fov:8})
        await page.mouse.move(195,400)
        await page.mouse.wheel(0,-2100)
        await page.waitForFunction(async()=> (await window.fieldSkyTool('sky_state',{})).state.fov===.25,null,{timeout:4000})
        assert.equal((await state()).selected,'HIP 24436')
        await page.mouse.wheel(0,4000)
        await page.waitForFunction(async()=> (await window.fieldSkyTool('sky_state',{})).state.fov===110,null,{timeout:4000})
        for(const [legacy,limit,expected] of [[true,8,.25],[true,3,3],[false,8,8]]){
            fixture=config.replace('minFov = 0.25','minFov = '+limit)
            if(legacy)fixture=fixture.replace(/^deepZoom = .*$/m,'')
            await page.reload()
            await connect(page)
            assert.equal((await state()).minFov,expected)
        }
        assert.deepEqual(errors,[])
        console.log('Zoom to 0.25° by pinch and wheel, tracking, limits and upgrade defaults passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
