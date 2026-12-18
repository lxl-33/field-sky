// Run from the project root with playwright-core and Chrome available.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,locale:'zh-CN'})
        const errors=[]
        page.on('pageerror',error=>errors.push(error))
        const config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('promptOnStart = true','promptOnStart = false')
            .replace(/^terrain = ".*"$/m,'terrain = "prairie"')
        let failRiver=true
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:config})
            if(failRiver&&url.pathname==='/terrain/yangtze.webp')return route.abort()
            return route.fulfill({path:'web/assets'+(url.pathname==='/'?'/index.html':url.pathname)})
        })
        const picker=page.locator('dialog#terrain-picker')
        const options=picker.locator('button[data-terrain]')
        async function open(){
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function')
            if(!await page.isVisible('#terrain-control'))await page.click('#graphics-menu summary')
            await page.click('button#terrain-control')
            await picker.waitFor()
        }
        async function selected(id,name){
            assert.equal(await page.textContent('#terrain-name'),name)
            assert.equal(await picker.locator('[aria-pressed=true]').getAttribute('data-terrain'),id)
        }
        await page.goto('http://localhost/')
        await open()
        await selected('prairie','纯草原')
        assert.equal(await options.count(),3)
        const previews=options.locator('img')
        assert.equal(await previews.count(),3)
        await previews.evaluateAll(images=>Promise.all(images.map(image=>image.decode())))
        await picker.locator('[data-terrain=cabin]').click()
        await picker.waitFor({state:'hidden'})
        await page.waitForFunction(()=>localStorage.getItem('fieldsky.config.toml')?.includes('terrain = "cabin"'))
        await page.reload()
        await open()
        await selected('cabin','草原木屋')
        const river=picker.locator('[data-terrain=yangtze]')
        await river.click()
        await picker.locator('#terrain-status').filter({hasText:/失败/}).waitFor()
        await selected('cabin','草原木屋')
        failRiver=false
        await river.click()
        await picker.waitFor({state:'hidden'})
        await selected('yangtze','长江暮色')
        const result=await page.evaluate(()=>window.fieldSkyTool('sky_terrain',{terrain:'prairie'}))
        assert.equal(result.terrain,'prairie')
        await open()
        await selected('prairie','纯草原')
        await page.keyboard.press('Escape')
        await picker.waitFor({state:'hidden'})
        await selected('prairie','纯草原')
        assert.deepEqual(errors,[])
        console.log('Landscape previews, persistence, retry, sky tool and dismissal passed')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
