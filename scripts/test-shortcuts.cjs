// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

async function test(browser){
    const page=await browser.newPage({viewport:{width:390,height:820},locale:'zh-CN'})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error))
    await page.addInitScript(()=>{
        window.calls=[]
        window.FieldSky={supportsChat:()=>true,configure(){},setObserver(){},follow:on=>window.calls.push(on),
            writeConfig:value=>window.saved=value}
    })
    let config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
        .replace('promptOnStart = true','promptOnStart = false')
        .replace(/\[layout.icons.search\][\s\S]*?\[layout.icons.tools\]/,'[layout.icons.tools]')
        .replace('top = [ "weather"','top = [ "search", "follow", "weather"')
        .replace('readout = [ "target" ]','readout = [ "target", "coordinates" ]')
        .replace(/^readout = ".*"$/m,'')
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!=='http://localhost')return route.abort()
        if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
        return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
    })
    await page.goto('http://localhost/')
    await page.waitForFunction(()=>window.saved)
    assert.equal(await page.isVisible('#coordinates'),false)
    assert.equal(await page.isVisible('#view-mode'),false)
    const box=id=>page.locator('main > #'+id).boundingBox()
    async function drag(id,x,y){
        const start=await box(id)
        await page.mouse.move(start.x+22,start.y+22)
        await page.mouse.down()
        await page.mouse.move(x,y,{steps:6})
        await page.mouse.up()
        const end=await box(id)
        assert.ok(Math.abs(end.x+22-x)<1&&Math.abs(end.y+22-y)<1)
        return end
    }
    const follow=await box('follow')
    const chat=await drag('ai-chat',275,320)
    assert.equal(await page.isVisible('#chat-editor'),false)
    const search=await drag('search',330,180)
    assert.deepEqual(await box('follow'),follow)
    assert.equal(await page.isVisible('#search-editor'),false)
    const moved=await drag('follow',320,440)
    assert.deepEqual(await page.evaluate(()=>window.calls),[])
    assert.deepEqual(await box('search'),search)
    await page.click('#search')
    await page.waitForSelector('#search-editor[open]')
    await page.keyboard.press('Escape')
    await page.click('#follow')
    assert.deepEqual(await page.evaluate(()=>window.calls),[true])
    await page.click('#follow')
    config=await page.evaluate(()=>window.saved)
    await page.reload()
    await page.waitForFunction(()=>window.saved)
    assert.deepEqual(await box('search'),search)
    assert.deepEqual(await box('follow'),moved)
    assert.deepEqual(await box('ai-chat'),chat)
    await page.setViewportSize({width:820,height:390})
    await page.waitForFunction(()=>document.querySelector('#follow').getBoundingClientRect().bottom<=390)
    assert.deepEqual(errors,[])
    console.log('Legacy layout, independent drag, tap, reload and rotation passed')
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await test(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
