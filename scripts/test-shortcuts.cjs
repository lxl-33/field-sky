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
        .replace(/^searchMenu = .*$/m,'')
        .replace('iconOrder = ["follow"','iconOrder = ["search", "follow"')
        .replace(/\[layout.icons.follow\][\s\S]*?\[layout.icons.tools\]/,'[layout.icons.search]\nvisible = true\nbottomOffsetPx = 156\n\n[layout.icons.tools]')
        .replace('top = [ "search", "weather"','top = [ "follow", "weather"')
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
        assert.ok(Math.abs(end.x+22-x)<1&&Math.abs(end.y+22-y)<1,JSON.stringify({id,start,end,x,y}))
        return end
    }
    const home=page.locator('.home-action:visible')
    assert.equal(await home.count(),5)
    assert.equal(await page.locator('main > #search').count(),0)
    assert.equal(await page.locator('#slot-top > #search').count(),1)
    const aligned=async()=>home.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top))
    assert.equal(new Set(await aligned()).size,1)
    if(process.env.DOCK_PREVIEW)await page.screenshot({path:'build/sky-home.png'})
    async function checkFollow(on){
        const state=await page.locator('#follow').evaluate(button=>{
            const style=getComputedStyle(button),neighbor=getComputedStyle(document.getElementById('speed'))
            return {
                pressed:button.getAttribute('aria-pressed'),
                caption:getComputedStyle(button,'::after').content,
                sameSurface:style.backgroundColor===neighbor.backgroundColor&&style.color===neighbor.color,
                center:getComputedStyle(button.querySelector('circle')).fill
            }
        })
        assert.equal(state.pressed,String(on))
        assert.equal(state.caption,on?'"跟随中"':'"跟随"')
        assert.equal(state.sameSurface,true)
        assert.equal(state.center!=='none',on)
    }
    await checkFollow(false)
    await page.click('#follow')
    await checkFollow(true)
    await page.evaluate(()=>window.dispatchEvent(new Event('unavailable')))
    await checkFollow(false)
    assert.deepEqual(await page.evaluate(()=>window.calls.splice(0)),[true,false])
    const original=await box('follow')
    await page.mouse.move(original.x+22,original.y+22)
    await page.mouse.down()
    await page.mouse.move(211,original.y+22,{steps:6})
    await page.mouse.up()
    assert.ok((await box('follow')).x>original.x+80)
    assert.equal(new Set(await aligned()).size,1)
    await page.click('#tools-menu summary')
    await page.click('#dock-toggle')
    await page.keyboard.press('Escape')
    const follow=await box('follow')
    const chat=await drag('ai-chat',275,320)
    assert.equal(await page.isVisible('#chat-editor'),false)
    const speed=await drag('speed',330,180)
    assert.deepEqual(await box('follow'),follow)
    assert.equal(await page.isVisible('#speed-editor'),false)
    const moved=await drag('follow',320,440)
    assert.deepEqual(await page.evaluate(()=>window.calls),[])
    assert.deepEqual(await box('speed'),speed)
    await page.click('#tools-menu summary')
    assert.equal(await page.locator('#slot-top > :visible').first().getAttribute('id'),'search')
    if(process.env.DOCK_PREVIEW)await page.screenshot({path:'build/search-tools.png'})
    await page.click('#slot-top #search')
    await page.waitForSelector('#search-editor[open]')
    assert.equal(await page.locator('#tools-menu').evaluate(menu=>menu.open),false)
    await page.fill('#query','天狼星')
    assert.match(await page.innerText('#results'),/天狼星/)
    await page.click('#search-editor .editor-head button')
    await page.click('#follow')
    assert.deepEqual(await page.evaluate(()=>window.calls),[true])
    await checkFollow(true)
    await page.click('#follow')
    await checkFollow(false)
    config=await page.evaluate(()=>window.saved)
    await page.reload()
    await page.waitForFunction(()=>window.saved)
    assert.deepEqual(await box('speed'),speed)
    assert.equal(await page.locator('#slot-top > #search').count(),1)
    assert.equal(await home.count(),5)
    assert.doesNotMatch(config,/\[layout.icons.search\]|iconOrder = [^\n]*"search"/)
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
