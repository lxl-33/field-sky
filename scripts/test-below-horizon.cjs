// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser,projection,mode){
    const page=await browser.newPage({viewport:{width:390,height:820}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.clock.setFixedTime(new Date('2026-12-22T12:00Z'))
    let config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
        // Sample exact altitudes independently of the pan dead zone.
        .replace('startPx = 8','startPx = 0').replace('jitterPx = 1.5','jitterPx = 0')
        .replace('projection = "fixed"', 'projection = "'+projection+'"')
        .replace('altitude = 14','altitude = 0')
        .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
    if(mode!=='default')config=config.replace('blackBelowHorizon = true',mode==='legacy'?'':'blackBelowHorizon = false')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('0.0°'))
    async function black(){
        return page.evaluate(()=>{
            const sky=document.querySelector('#sky')
            const pixels=sky.getContext('2d').getImageData(0,0,sky.width,sky.height).data
            return new Uint32Array(pixels.buffer).every(pixel=>pixel===0xff000000)
        })
    }
    assert.equal(await black(),false)
    await page.mouse.move(190,610)
    await page.mouse.down()
    // Sample the same part of the lower sky while crossing the horizon.
    async function brightnessAt(y,altitude){
        await page.mouse.move(190,y)
        await page.waitForFunction(alt=>document.querySelector('#coordinates').textContent.includes(alt+'°'),altitude)
        return page.evaluate(()=>{
            const sky=document.querySelector('#sky')
            const pixels=sky.getContext('2d').getImageData(0,sky.height-1,sky.width,1).data
            return pixels.reduce((sum,v,i)=>sum+(i%4===2?v:0),0)/sky.width
        })
    }
    const edge=await brightnessAt(604,'-1.0')
    const middle=await brightnessAt(488,'-20.0')
    const deep=await brightnessAt(427,'-30.0')
    assert.ok(edge>90)
    if(mode!=='disabled'){
        assert.ok(middle>edge*.35&&middle<edge*.7)
        assert.ok(deep>0&&deep<middle*.5)
    }
    await page.mouse.move(190,310,{steps:4})
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('-49.2°'))
    assert.equal(await black(),mode!=='disabled')
    if(mode!=='disabled'){
        const coverage=await page.evaluate(()=>{
            const overlay=document.querySelector('#overlay')
            const pixels=overlay.getContext('2d').getImageData(0,0,overlay.width,overlay.height).data
            return new Uint32Array(pixels.buffer).filter(pixel=>pixel!==0).length/(overlay.width*overlay.height)
        })
        assert.ok(coverage>0&&coverage<.25)
    }
    const returning=await brightnessAt(488,'-20.0')
    assert.ok(Math.abs(returning-middle)<2)
    await page.mouse.move(190,680,{steps:4})
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('#coordinates').textContent.includes('11.5°'))
    assert.equal(await black(),false)
    assert.deepEqual(errors,[])
    await page.close()
    console.log(projection,mode,'passed')
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        await test(browser,'fixed','default')
        await test(browser,'perspective','legacy')
        await test(browser,'fixed','disabled')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
