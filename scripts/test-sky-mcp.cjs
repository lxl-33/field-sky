const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const assert=require('node:assert/strict')
async function test(){
    const child=spawn(process.execPath,['scripts/sky-mcp.cjs','--headless'],{stdio:['pipe','pipe','inherit']})
    const replies=createInterface({input:child.stdout})[Symbol.asyncIterator]()
    let id=0
    async function rpc(method,params={}){
        child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,id:++id,params})+'\n')
        const reply=JSON.parse((await replies.next()).value)
        assert.equal(reply.id,id)
        return reply
    }
    async function call(name,args={}){
        const {result}=await rpc('tools/call',{name,arguments:args})
        const data=JSON.parse(result.content[0].text)
        assert.equal(result.isError,!!data.error,name)
        return data
    }
    try{
        assert.ok((await rpc('initialize',{protocolVersion:'2025-11-25'})).result.capabilities.tools)
        child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
        const tools=(await rpc('tools/list')).result.tools
        assert.ok(tools.some(t=>t.name==='sky_weather'))
        for(const name of ['sky_position','sky_visible','sky_separation','sky_plan','sky_track','sky_zoom','sky_shift']){
            const tool=tools.find(t=>t.name===name)
            assert.ok(tool,name)
            assert.equal(tool.inputSchema.additionalProperties,false)
            assert.deepEqual(tool.inputSchema.required,Object.keys(tool.inputSchema.properties))
        }
        const id='HIP 113368'
        assert.equal((await call('sky_position',{id})).error,'location_required')
        assert.equal((await call('sky_track',{on:true})).error,'no_selection')
        assert.equal((await call('sky_shift',{minutes:.5})).error,'invalid_arguments')
        assert.equal((await call('sky_zoom',{fov:181})).error,'invalid_fov')
        assert.equal((await call('sky_visible',{scope:'sky',limit:21})).error,'invalid_arguments')
        assert.equal(tools.find(t=>t.name==='sky_speed').inputSchema.properties.rate.minimum,-1101)
        assert.equal((await call('sky_speed',{rate:-1101})).state.rate,-1101)
        assert.equal((await call('sky_speed',{rate:-1102})).error,'invalid_arguments')
        assert.equal((await call('sky_live')).state.rate,1)
        assert.equal((await rpc('tools/call',{name:'eval'})).error.code,-32602)
        assert.equal((await call('sky_city',{city:'北京市'})).city,'北京')
        assert.equal((await call('sky_coordinates',{lat:91,lon:0})).error,'invalid_arguments')
        assert.equal((await call('sky_weather',{city:'xxyy'})).error,'unknown_city')
        assert.equal((await call('sky_state')).state.display.city,'北京')
        assert.equal((await call('sky_time',{localTime:'2027-02-29T22:00'})).error,'invalid_local_time')
        assert.equal((await call('sky_time',{localTime:'2028-02-29T22:00'})).localTime,'2028-02-29T22:00')
        const before=(await call('sky_speed',{rate:0})).state
        const pos=await call('sky_position',{id})
        assert.equal(pos.zh,'北落师门')
        assert.equal(pos.constellation,'PsA')
        assert.equal(pos.time,before.time)
        assert.equal((await call('sky_position',{id:'Moon'})).magnitude,null)
        assert.equal((await call('sky_position',{id:'Ori'})).type,'constellationLabel')
        assert.equal((await call('sky_position',{id:'x'})).error,'unknown_target')
        const sky=await call('sky_visible',{scope:'sky',limit:4})
        assert.equal(sky.stars.length,4)
        assert.ok(sky.stars.every((s,i)=>s.aboveHorizon&&(!i||s.magnitude>=sky.stars[i-1].magnitude)))
        assert.ok(sky.solarSystem.every(s=>s.magnitude===null&&s.aboveHorizon))
        assert.ok(!JSON.stringify(sky).includes('"lat"'))
        const pair={id:'HIP 25930',otherId:'HIP 26311'}
        const sep=await call('sky_separation',pair)
        assert.ok(sep.degrees>1&&sep.degrees<2)
        assert.equal((await call('sky_separation',{id,otherId:id})).degrees,0)
        assert.equal((await call('sky_separation',{id,otherId:'no'})).error,'unknown_target')
        const plan=await call('sky_plan',{id})
        assert.equal(plan.start,before.time)
        assert.equal(plan.horizon,'crosses')
        assert.equal(plan.sunBelow,12)
        assert.deepEqual((await call('sky_state')).state,before)
        const picked=sky.stars[0].id
        const centered=(await call('sky_center',{id:picked})).state
        assert.equal((await call('sky_track',{on:true})).state.trackingTarget,true)
        const zoomed=(await call('sky_zoom',{fov:20})).state
        assert.equal(zoomed.fov,20)
        assert.equal(zoomed.trackingTarget,true)
        assert.equal(zoomed.azimuth,centered.azimuth)
        const field=await call('sky_visible',{scope:'view',limit:5})
        assert.ok(field.stars.some(s=>s.id===picked))
        assert.ok(field.stars.every(s=>s.inView))
        const shifted=await call('sky_shift',{minutes:-90})
        assert.ok(Math.abs(Date.parse(shifted.time)-Date.parse(before.time)+5400000)<20)
        const stopped=(await call('sky_track',{on:false})).state
        assert.equal(stopped.trackingTarget,false)
        assert.equal(stopped.rate,0)
        assert.equal(stopped.selected,picked)
        assert.equal((await call('sky_shift',{minutes:1e15})).error,'time_out_of_range')
        assert.equal((await call('sky_state')).state.time,stopped.time)
        assert.equal((await call('sky_layer',{layer:'lines',mode:'all'})).layers.lines,'all')
        assert.equal((await call('sky_home',{icon:'all',show:false})).hiddenControls.length,5)
        assert.deepEqual((await call('sky_home',{icon:'all',show:true})).hiddenControls,[])
        assert.equal((await call('sky_theme',{theme:'line'})).theme,'line')
        assert.equal((await call('sky_theme',{theme:'classical'})).theme,'classical')
        assert.equal((await call('sky_theme',{theme:'__proto__'})).error,'unknown_theme')
        assert.equal((await call('sky_adjust',{setting:'artOpacity',value:.4})).artOpacity,.4)
        assert.equal((await call('sky_accent',{color:'#ffcc77'})).accent,'#ffcc77')
        assert.equal((await call('sky_adjust',{setting:'brightness',value:56})).brightness,56)
        assert.equal((await call('sky_move',{icon:'search',x:50,y:30})).error,'invalid_arguments')
        assert.equal((await call('sky_move',{icon:'speed',x:50,y:30})).x,50)
        assert.equal((await call('sky_switch',{feature:'ground',on:false})).ground,false)
        assert.equal((await call('sky_switch',{feature:'__proto__',on:true})).error,'invalid_arguments')
        assert.equal((await call('sky_panel',{panel:'search'})).opened,'search')
        console.log(tools.length+' MCP tools, location, time, display and validation passed')
    }finally{child.stdin.end()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
