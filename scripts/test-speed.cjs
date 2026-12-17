const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:360,height:800},locale:'zh-CN',hasTouch:true})
        page.setDefaultTimeout(5000)
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        let config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        await page.goto('http://localhost/')
        const rate=async n=>page.waitForSelector('#speed[data-rate="'+n+'×"]')
        await rate(1)
        await page.tap('#speed')
        const wheels=page.locator('.speed-wheel')
        const digits=()=>wheels.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-valuenow')).join(''))
        assert.equal(await digits(),'000001')
        const session=await page.context().newCDPSession(page)
        const box=await wheels.nth(2).boundingBox()
        for(const [type,y] of [['touchStart',100],['touchMove',56],['touchEnd',0]])
            await session.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:box.x+15,y:box.y+y}]:[]})
        assert.equal(await digits(),'001001')
        await wheels.nth(5).hover()
        await page.mouse.wheel(0,-100)
        await page.waitForFunction(()=>document.querySelector('#speed-value').textContent==='1000×')
        await rate(1)
        if(process.env.SPEED_PREVIEW)await page.screenshot({path:'build/speed.png'})
        await page.click('#speed-apply')
        await rate(1000)
        await page.click('#speed')
        await page.click('#speed-pause')
        await rate(0)
        await page.click('#speed')
        assert.equal(await digits(),'000000')
        for(let i=0;i<6;i++)await wheels.nth(i).press('ArrowDown')
        assert.equal(await digits(),'999999')
        await page.click('#speed-apply')
        await rate(999999)
        await page.click('#speed')
        await page.click('#speed-normal')
        await rate(1)
        await page.click('#speed')
        await page.click('#speed-live')
        await rate(1)
        config=config.replace(/^speed = .*$/m,'').replace(/\[features.speed\][^[]+/,'').replace(/\[layout.icons.speed\][^[]+/,'')
        await page.reload()
        await rate(1)
        const trigger=await page.locator('#speed').boundingBox()
        await page.mouse.move(trigger.x+22,trigger.y+22)
        await page.mouse.down()
        await page.mouse.move(280,260,{steps:6})
        await page.mouse.up()
        assert.equal(await page.isVisible('#speed-editor'),false)
        await page.reload()
        await rate(1)
        assert.ok(Math.abs((await page.locator('#speed').boundingBox()).x-258)<1)
        config+='\n[features.speed]\nenabled = false\n'
        await page.reload()
        await page.waitForSelector('#search.shortcut')
        assert.equal(await page.isVisible('#speed'),false)
        const times=await page.evaluate(async()=>{
            const {observationClock}=await import('/js/clock.js')
            let t=0
            const start=new Date(2026,0,1).getTime()
            const original=Date.now
            performance.now=()=>t
            Date.now=()=>start+t
            try{
                const clock=observationClock('zh-CN',{hoursEachSide:20,stepMinutes:1,firstYear:1800,lastYear:2050},()=>{})
                clock.setRate(3600)
                t=1000
                const hour=clock.now()-start
                clock.setRate(0)
                t=6000
                const paused=clock.now()-start
                clock.setRate(1)
                t=7000
                const resumed=clock.now()-start
                clock.setRate(999999)
                t+=1e6
                const end=clock.now()===new Date(2051,0,1).getTime()-1&&clock.rate()===0
                clock.live()
                return [hour,paused,resumed,end,clock.now()===Date.now()]
            }finally{delete performance.now;Date.now=original}
        })
        assert.deepEqual(times,[3600000,3600000,3601000,true,true])
        assert.deepEqual(errors,[])
        console.log('Six wheels, touch, mouse, pause, maximum, normal, live and migration passed')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
