const path=require('node:path')
const {createInterface}=require('node:readline/promises')
const {skyTools}=require('../web/assets/js/sky-tools.js')

async function respond(body){
    const response=await fetch('https://api.openai.com/v1/responses',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
        headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify(body)
    })
    if(!response.ok)throw Error('OpenAI HTTP '+response.status)
    return response.json()
}

async function ask(prompt,execute,model,request=respond){
    const input=[{role:'user',content:prompt}]
    for(let turn=0;turn<10;turn++){
        const response=await request({
            model,input:[...input],tools:skyTools,parallel_tool_calls:false,store:false,
            include:['reasoning.encrypted_content'],
            instructions:'你操作 FieldSky 星图。先搜索再居中，不猜编号，歧义时询问。只执行用户要求的动作。依据工具结果简短回答，区分星图居中和当地实际可见。'
        })
        if(response.status!=='completed')throw Error('响应未完成，已停止后续操作')
        const calls=response.output.filter(item=>item.type==='function_call')
        if(!calls.length)return response.output.filter(item=>item.type==='message')
            .flatMap(item=>item.content.map(part=>part.text||part.refusal)).join('\n')
        input.push(...response.output)
        for(const call of calls){
            let args
            try{args=JSON.parse(call.arguments)}catch{args=null}
            const result=await execute(call.name,args)
            input.push({type:'function_call_output',call_id:call.call_id,output:JSON.stringify(result)})
        }
    }
    throw Error('达到调用轮数上限，已停止')
}

async function desktop(headless=false){
    const {chromium}=require('playwright-core')
    const env={...process.env}
    delete env.OPENAI_API_KEY
    const browser=await chromium.launch({channel:'chrome',headless,env})
    try{
        const page=await browser.newPage({locale:'zh-CN'})
        const root=path.resolve(__dirname,'../web/assets')
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='https://fieldsky.local')return route.abort()
            return route.fulfill({path:path.join(root,url.pathname)}).catch(()=>route.abort())
        })
        await page.goto('https://fieldsky.local/index.html')
        return {page,close:()=>browser.close()}
    }catch(error){await browser.close();throw error}
}

async function android(){
    const {_android}=require('playwright-core')
    const devices=await _android.devices({omitDriverInstall:true})
    const serial=process.env.ANDROID_SERIAL
    const device=serial?devices.find(d=>d.serial()===serial):devices.length===1?devices[0]:null
    const close=()=>Promise.all(devices.map(d=>d.close()))
    try{
        if(!device)throw Error('请连接一台已授权的 ADB 设备，或指定 ANDROID_SERIAL')
        const webview=await device.webView({pkg:'org.fieldsky.app'},{timeout:10000})
        const page=await webview.page()
        if(page.url()!=='https://appassets.androidplatform.net/index.html')throw Error('星图页面地址不符')
        return {page,close}
    }catch(error){await close();throw error}
}

async function connect(page){
    await page.waitForFunction(()=>typeof window.fieldSkyTool==='function',null,{timeout:15000})
        .catch(()=>{throw Error('星图尚未就绪，请检查版本和 features.skyTools.enabled')})
    return (name,args)=>page.evaluate(([name,args])=>document.hidden?
        {error:'page_hidden'}:window.fieldSkyTool(name,args),[name,args])
}

async function main(){
    const offline=process.argv.includes('--offline')
    if(!offline&&(!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL))
        throw Error('请先设置 OPENAI_API_KEY 和 OPENAI_MODEL，或使用 --offline')
    const session=await (process.argv.includes('--android')?android():desktop())
    const terminal=createInterface({input:process.stdin,output:process.stdout})
    session.page.once('close',()=>terminal.close())
    try{
        const execute=await connect(session.page)
        console.log(offline?'输入 JSON 数组 [工具名, 参数]，/quit 退出':'输入星图指令，/quit 退出')
        for await(const line of terminal){
            if(line.trim()==='/quit')break
            if(!line.trim())continue
            try{
                if(offline){
                    const [name,args]=JSON.parse(line)
                    console.log(await execute(name,args))
                }else console.log(await ask(line,execute,process.env.OPENAI_MODEL))
            }catch(error){console.error(error.message)}
        }
    }finally{terminal.close();await session.close()}
}
module.exports={skyTools,ask,connect,desktop,android}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1})
