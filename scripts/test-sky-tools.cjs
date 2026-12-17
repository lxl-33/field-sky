const assert=require('node:assert/strict')
const {desktop,connect,ask,skyTools}=require('./fieldsky-gpt.cjs')
async function test(){
    const {page,close}=await desktop(true)
    try{
        const errors=[]
        page.on('pageerror',e=>errors.push(e))
        const run=await connect(page)
        assert.equal((await run('sky_speed',{rate:0})).state.rate,0)
        const view={azimuth:155,altitude:35,fov:42}
        const {state}=await run('sky_view',view)
        for(const k in view)assert.equal(state[k],view[k])
        for(const [name,args] of [['eval',{}],['sky_state',null],['sky_night',{on:'true'}],
            ['sky_speed',{rate:2004}],['sky_speed',{rate:1.2}],['sky_center',{id:'unknown'}],
            ['sky_view',{...view,fov:0}],['sky_view',{...view,altitude:91}],['sky_state',{extra:0}]]){
            assert.ok((await run(name,args)).error)
        }
        assert.deepEqual((await run('sky_state',{})).state,state)
        const call=(name,args)=>({type:'function_call',name,arguments:JSON.stringify(args),call_id:name})
        const reply=await ask('定位天狼星',run,'mock',async body=>{
            assert.deepEqual(body.tools,skyTools)
            const last=body.input.at(-1)
            let output
            if(last.role==='user')output=call('sky_search',{query:'天狼星'})
            else{
                assert.equal(last.type,'function_call_output')
                const result=JSON.parse(last.output)
                if(last.call_id==='sky_search'){
                    assert.equal(result.matches[0].id,'HIP 32349')
                    output=call('sky_center',{id:result.matches[0].id})
                }else{
                    assert.equal(last.call_id,'sky_center')
                    assert.equal(result.state.selected,'HIP 32349')
                    assert.notEqual(result.state.azimuth,155)
                    output={type:'message',content:[{type:'output_text',text:'完成'}]}
                }
            }
            return {status:'completed',output:[output]}
        })
        assert.equal(reply,'完成')
        assert.match(await page.locator('#target-name').textContent(),/天狼星/)
        assert.equal((await run('sky_center',{id:'Ori'})).state.selected,'Ori')
        await run('sky_night',{on:true})
        assert.equal(await page.locator('#night').getAttribute('aria-pressed'),'true')
        assert.equal((await run('sky_live',{})).state.rate,1)
        const config=require('node:fs').readFileSync('web/assets/fieldsky.config.toml','utf8')
        await page.route('**/fieldsky.config.toml',route=>route.fulfill({
            body:config.replace('[features.skyTools]\nenabled = true','[features.skyTools]\nenabled = false')
        }))
        await page.reload()
        await page.waitForSelector('#speed[data-rate]')
        assert.equal(await page.evaluate(()=>typeof window.fieldSkyTool),'undefined')
        assert.deepEqual(errors,[])
        console.log('FieldSky browser controls and simulated Responses loop passed')
    }finally{await close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
