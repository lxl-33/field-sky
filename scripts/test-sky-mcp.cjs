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
        return JSON.parse(result.content[0].text)
    }
    try{
        assert.ok((await rpc('initialize',{protocolVersion:'2025-11-25'})).result.capabilities.tools)
        child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
        const tools=(await rpc('tools/list')).result.tools
        assert.ok(tools.some(t=>t.name==='sky_weather'))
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
