// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:400,height:820},hasTouch:true})
        const errors=[]
        page.on('pageerror',error=>errors.push(error))
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        await page.goto('http://localhost/')
        await page.waitForFunction(()=>document.querySelector('#place')?.onclick!=null)
        await page.waitForSelector('#panel[open]')
        assert.equal(await page.evaluate(()=>document.activeElement.id),'city')
        await page.evaluate(()=>window.dispatchEvent(new CustomEvent('gpsStatus',{detail:{key:'gpsPermission'}})))
        assert.ok(await page.textContent('#gpsStatus'))
        await page.selectOption('#city','Shanghai')
        assert.equal(await page.inputValue('#lat'),'31.2304')
        assert.equal(await page.inputValue('#lon'),'121.4737')
        await page.click('#location button[type=submit]')
        await page.waitForFunction(()=>localStorage.getItem('fieldsky.config.toml')?.includes('121.4737'))
        await page.reload()
        await page.waitForFunction(()=>document.querySelector('#place')?.onclick!=null)
        assert.equal(await page.locator('#panel').isVisible(),false)
        await page.evaluate(()=>document.getElementById('place').click())
        assert.equal(await page.inputValue('#city'),'Shanghai')
        await page.fill('#lat','30')
        assert.equal(await page.inputValue('#city'),'')
        await page.click('#panel .editor-head button')
        const fix={lat:31.123456789,lon:-121.987654321}
        const result=await page.evaluate(fix=>{
            const calls=[]
            window.FieldSky={setObserver:(lat,lon)=>calls.push({lat,lon})}
            const el=id=>document.getElementById(id)
            el('place').click()
            window.dispatchEvent(new CustomEvent('fix',{detail:fix}))
            el('place').click()
            const display=[el('lat').value,el('lon').value]
            el('location').requestSubmit()
            el('place').click()
            el('lat').value='-12.3456789'
            el('location').requestSubmit()
            return {display,calls}
        },fix)
        assert.deepEqual(result.display,['31.1235','-121.9877'])
        assert.deepEqual(result.calls,[fix,fix,{lat:-12.3456789,lon:fix.lon}])
        assert.deepEqual(errors,[])
    }finally{await browser.close()}
})()
