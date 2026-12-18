const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const fs=require('node:fs')

async function test(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const config=fs.readFileSync('web/assets/fieldsky.config.toml','utf8')
            .replace('version = 2','version = 2\nobserver = {lat=30,lon=0}')
        for(const mode of ['legacy','disabled','release']){
            const page=await browser.newPage({viewport:{width:360,height:740}})
            page.setDefaultTimeout(10000)
            const errors=[]
            page.on('pageerror',error=>errors.push(error.message))
            await page.addInitScript(mode=>{
                window.calls=[]
                window.FieldSky={
                    configure(){},readState(){return ''},writeConfig(){},follow(){},setObserver(){},languages(){return 'zh-CN'},
                    supportsChat(){return mode!=='release'},
                    chatStep(id,json){
                        const body=JSON.parse(json)
                        window.calls.push(body)
                        const response=body.prompt==='offline'?{status:0}:body.prompt==='setup'?{status:503}:
                            {status:200,step:body.prompt?{name:'sky_search',args:{query:body.prompt},cursor:'1'}:
                            body.cursor==='1'?{name:'sky_center',args:{id:body.result.matches[0].id},cursor:'2'}:
                            {text:'<b>'+body.result.state.selected+'</b>'}}
                        queueMicrotask(()=>window.dispatchEvent(new CustomEvent('skyChatReply',{detail:{id,...response}})))
                    }
                }
            },mode)
            await page.route('**/*',route=>{
                const url=new URL(route.request().url())
                if(url.origin!=='http://localhost')return route.abort()
                if(url.pathname==='/fieldsky.config.toml'){
                    const body=mode==='legacy'?config.replace(/^aiChat = .*$/m,'').replace(/\[features.aiChat\][^[]+/,'').replace('"aiChat", ',''):
                        mode==='disabled'?config.replace('[features.aiChat]\nenabled = true','[features.aiChat]\nenabled = false'):config
                    return route.fulfill({body})
                }
                return route.fulfill({path:'web/assets'+url.pathname})
            })
            await page.goto('http://localhost/index.html')
            await page.waitForFunction(()=>typeof window.fieldSkyTool==='function')
            await page.locator('#tools-menu summary').click()
            if(mode==='legacy'){
                await page.click('#ai-chat')
                for(const [query,result] of [['offline','USB'],['setup','模型和密钥'],['天狼星','<b>HIP 32349</b>']]){
                    await page.fill('#chat-input',query)
                    await page.press('#chat-input','Enter')
                    await page.waitForFunction(text=>document.querySelector('#chat-log p:last-child')?.textContent.includes(text),result)
                }
                assert.equal(await page.locator('#chat-log b').count(),0)
                assert.equal(await page.evaluate(()=>window.calls.length),5)
                await page.click('#chat-editor header button')
                assert.match(await page.locator('#target-name').textContent(),/天狼星/)
            }else assert.equal(await page.locator('#ai-chat').isVisible(),false)
            assert.deepEqual(errors,[])
            await page.close()
        }
        console.log('Android chat migration, tool loop, errors and disabled states passed')
    }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
