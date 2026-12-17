// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser){
    const page=await browser.newPage({viewport:{width:390,height:820},locale:'zh-CN'})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.clock.setFixedTime(new Date('2026-12-15T00:00Z'))
    const config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
        .replace(/\[features.centerNames\][^[]*/, '')
        .replace('altitude = 14','altitude = 60')
        .replace('azimuth = 180','azimuth = 150')
        .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.addInitScript(()=>{
        const ctx=CanvasRenderingContext2D.prototype
        const clear=ctx.clearRect,fill=ctx.fillText
        ctx.clearRect=function(...args){
            if(this.canvas.id==='overlay')window.names=[]
            return clear.apply(this,args)
        }
        ctx.fillText=function(name,x,y,...args){
            if(this.canvas.id==='overlay'&&this.fillStyle==='#e6cf9e')window.names.push({name,x,y})
            return fill.call(this,name,x,y,...args)
        }
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>window.names?.length>1)
    await page.click('#graphics-menu summary')
    await page.click('#constellations')
    for(const [all,center] of [['lines','centerLines'],['art','centerArt'],['constellationNames','centerNames']]){
        for(const id of [all,all+'Off',center]){
            await page.click('#'+id)
            assert.equal(await page.isChecked('#'+id),true)
            assert.equal(await page.locator('input[name="'+all+'"]:checked').count(),1)
        }
    }
    await page.waitForFunction(()=>window.names.length===1&&window.names[0].x===195)
    await page.waitForTimeout(600)
    await page.screenshot({path:'build/layer-modes.png'})
    const first=await page.evaluate(()=>window.names[0])
    assert.ok(Math.abs(first.y-410)<=44)
    await page.click('#graphics-menu summary')
    await page.mouse.move(330,280)
    await page.mouse.down()
    await page.mouse.move(238,280,{steps:6})
    await page.mouse.up()
    await page.waitForFunction(name=>window.names.length===1&&window.names[0].name!==name,first.name)
    await page.waitForFunction(()=>localStorage.getItem('fieldsky.config.toml')?.includes('features.centerNames'))
    await page.waitForTimeout(600)
    await page.reload()
    await page.waitForFunction(()=>window.names?.length===1&&window.names[0].x===195)
    for(const id of ['centerNames','centerLines','centerArt'])assert.ok(await page.isChecked('#'+id))
    const label=await page.evaluate(()=>window.names[0])
    await page.mouse.click(label.x,label.y)
    await page.waitForSelector('#object-details:not([hidden])')
    assert.deepEqual(errors,[])
    console.log('Centered label, pan, preferences and details passed',first,label)
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await test(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
