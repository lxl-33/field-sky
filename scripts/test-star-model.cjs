const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {desktop,connect}=require('./fieldsky-gpt.cjs')

async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        page.setDefaultTimeout(6000)
        const config=readFileSync('web/assets/fieldsky.config.toml','utf8').replace('durationMs = 1200','durationMs = 0')
        let fixture=config
        await page.route('**/fieldsky.config.toml',r=>r.fulfill({body:fixture}))
        await page.setViewportSize({width:390,height:844})
        await page.reload()
        const run=await connect(page)
        await run('sky_city',{city:'成都'})
        await run('sky_speed',{rate:0})
        await run('sky_time',{localTime:'2026-12-19T00:15'})
        const open=page.locator('#object-details .open-model')
        const model=page.locator('#star-model'),canvas=model.locator('canvas')
        const snapshot=async()=>{
            await page.waitForFunction(()=>document.querySelector('#star-model canvas')?.width===390)
            return canvas.evaluate(c=>{
                const {width:w,height:h}=c
                const data=c.getContext('2d').getImageData(0,h/2,w,1).data
                let r=0,b=0,width=0,hash=1
                for(let i=0;i<data.length;i+=4){
                    r+=data[i];b+=data[i+2]
                    if(Math.max(data[i],data[i+2])>85)width++
                    hash=Math.imul(hash,31)+data[i+1]|0
                }
                return {r,b,width,hash}
            })
        }
        const gaia='Gaia 2965695877329800960'
        await run('sky_search',{query:gaia})
        for(const [id,file] of [['HIP 24436','rigel'],['HIP 27989','betelgeuse'],[gaia,'gaia']]){
            await run('sky_details',{id})
            await open.click()
            await model.waitFor()
            assert.ok((await model.textContent()).includes(id))
            await canvas.evaluate(c=>Promise.all(c.getAnimations().map(a=>a.finished)))
            const first=await snapshot()
            assert.ok(first.width>300&&first.width<370,JSON.stringify(first))
            if(id==='HIP 24436')assert.ok(first.r<first.b)
            if(id==='HIP 27989')assert.ok(first.r>first.b)
            await page.screenshot({path:'build/model-'+file+'.png'})
            await page.mouse.move(140,410)
            await page.mouse.down()
            await page.mouse.move(224,447)
            await page.mouse.up()
            await page.waitForTimeout(300)
            assert.notEqual((await snapshot()).hash,first.hash)
            if(id===gaia){
                await canvas.evaluate(c=>{for(let i=0;i<26;i++)c.dispatchEvent(new WheelEvent('wheel',{deltaY:-700}))})
                await page.waitForTimeout(300)
                const after=await snapshot()
                assert.ok(after.width>370)
                await page.screenshot({path:'build/model-close.png'})
                await model.locator('footer button').last().click()
                await page.waitForTimeout(300)
                assert.notEqual((await snapshot()).hash,after.hash)
            }
            await model.locator('footer button').nth(1).click()
            await page.waitForTimeout(300)
            assert.deepEqual(await snapshot(),first)
            await page.keyboard.press('Escape')
            await model.waitFor({state:'hidden'})
            assert.ok(await open.isVisible())
            assert.equal((await run('sky_state',{})).state.selected,id)
        }
        await run('sky_details',{id:'Ori'})
        assert.ok(await open.isHidden())
        await page.locator('#object-details .dismiss').click()
        await run('sky_center',{id:'HIP 24436'})
        await run('sky_zoom',{fov:.25})
        await page.mouse.move(195,400)
        await page.mouse.wheel(0,-100)
        await model.waitFor()
        const session=await page.context().newCDPSession(page)
        const touch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:400,id}))})
        const pinch=async()=>{
            await touch('touchStart',150,240)
            for(const d of [60,90,110,130])await touch('touchMove',195-d,195+d)
            await touch('touchEnd')
        }
        await pinch()
        await page.waitForTimeout(300)
        assert.match(await model.locator('footer button').nth(1).textContent(),/×/)
        await model.locator('.dismiss').click()
        await pinch()
        await model.waitFor()
        await model.locator('.dismiss').click()
        fixture=config.replace('[features.starModel]\nenabled = true','[features.starModel]\nenabled = false')
        await page.reload()
        await connect(page)
        await run('sky_details',{id:'HIP 24436'})
        assert.ok(await open.isHidden())
        assert.deepEqual(errors,[])
        console.log('3D: half-screen sphere, blue/red, Gaia, rotation, >50 zoom stops, reset, pinch, wheel, exit and opt-out passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
