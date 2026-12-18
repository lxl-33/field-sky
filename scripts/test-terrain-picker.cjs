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
        const {parse,stringify}=await import('../web/assets/js/vendor/smol-toml/index.js')
        const config=parse(fs.readFileSync('web/assets/fieldsky.config.toml','utf8'))
        config.features.location.promptOnStart=false
        config.features.ground.terrain='yangtze'
        const defaults=stringify(config)
        // Simulate a saved preference from before the standalone prairie was retired.
        config.features.ground.terrain='prairie'
        await page.addInitScript(({defaults,saved})=>{
            if(localStorage.getItem('fieldsky.config.toml'))return
            localStorage.setItem('fieldsky.config.source',defaults)
            localStorage.setItem('fieldsky.config.toml',saved)
        },{defaults,saved:stringify(config)})
        let failRiver=true
        const textures=new Set()
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/fieldsky.config.toml')return route.fulfill({body:defaults})
            if(failRiver&&url.pathname==='/terrain/yangtze.webp')return route.abort()
            if(/^\/terrain\/(cabin|yangtze)\.webp$/.test(url.pathname))textures.add(url.pathname)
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
        const tool=terrain=>page.evaluate(terrain=>window.fieldSkyTool('sky_terrain',{terrain}),terrain)
        async function selected(id){
            const current=picker.locator('[aria-pressed=true]')
            assert.equal(await current.getAttribute('data-terrain'),id)
            const name=await current.locator('[data-text="'+id+'"]').textContent()
            assert.ok(name.trim())
            assert.equal(await page.textContent('#terrain-name'),name)
            assert.equal(await page.evaluate(()=>window.fieldSkyTool('sky_state',{}).state.display.terrain),id)
            const saved=await page.evaluate(()=>localStorage.getItem('fieldsky.config.toml'))
            assert.equal(parse(saved).features.ground.terrain,id)
            assert.ok(textures.has('/terrain/'+id+'.webp'))
        }
        await page.goto('http://localhost/')
        await open()
        await selected('cabin')
        assert.deepEqual(await options.evaluateAll(items=>items.map(item=>item.dataset.terrain).sort()),['cabin','yangtze'])
        for(const id of ['cabin','yangtze']){
            const preview=picker.locator('[data-terrain="'+id+'"] img')
            assert.equal(await preview.getAttribute('src'),'terrain/preview-'+id+'.webp')
            await preview.evaluate(image=>image.decode())
        }
        assert.equal((await tool('prairie')).error,'invalid_arguments')
        assert.equal((await tool('yangtze')).error,'terrain_unavailable')
        await selected('cabin')
        const river=picker.locator('[data-terrain=yangtze]')
        await river.click()
        await picker.locator('#terrain-status').filter({hasText:/失败/}).waitFor()
        await selected('cabin')
        failRiver=false
        await river.click()
        await picker.waitFor({state:'hidden'})
        await selected('yangtze')
        await page.reload()
        await open()
        await selected('yangtze')
        assert.equal((await tool('cabin')).terrain,'cabin')
        await selected('cabin')
        await page.keyboard.press('Escape')
        await picker.waitFor({state:'hidden'})
        await selected('cabin')
        assert.equal((await tool('yangtze')).terrain,'yangtze')
        await open()
        await picker.locator('[data-terrain=cabin]').click()
        await picker.waitFor({state:'hidden'})
        await selected('cabin')
        assert.deepEqual(errors,[])
        console.log('Landscape migration, both previews, persistence, retry, sky tool and dismissal passed')
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
