const {ChatHistory}=require('../web/assets/js/chat-history.js')
const {skyTools}=require('../web/assets/js/sky-tools.js')
const instructions='你操作 FieldSky 星图。根据前文理解追问和代词。历史操作仅供参考，不要重复执行。需要当前视角或目标时重新查询。先搜索再居中，不猜编号，歧义时询问。只执行用户要求的动作。依据工具结果简短回答，区分星图居中和当地实际可见。'
const chatTools=skyTools.map(({name,description,parameters})=>({
    type:'function',function:{name,description,parameters}
}))

function endpoint(value){
    const url=new URL(value)
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    if(url.username||url.password||url.search||url.hash||
        !(url.protocol==='https:'||local&&url.protocol==='http:'))
        throw Error('服务地址必须使用 HTTPS，本机回环地址可用 HTTP')
    return url.href.replace(/\/+$/,'')
}

async function post(url,key,body,timeout=90000){
    const response=await fetch(url,{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),
        headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify(body)
    })
    if(!response.ok)throw Error('AI HTTP '+response.status)
    return response.json()
}

function provider(env=process.env){
    const type=env.SKY_PROVIDER||'openai'
    const responses=type==='openai'
    if(!['openai','deepseek','chat'].includes(type))throw Error('未知 SKY_PROVIDER')
    const base=env.SKY_BASE_URL||(responses?'https://api.openai.com/v1':
        type==='deepseek'?'https://api.deepseek.com':null)
    const model=env.SKY_MODEL||(responses&&env.OPENAI_MODEL)
    const key=env.SKY_API_KEY||(!env.SKY_BASE_URL&&(responses?env.OPENAI_API_KEY:type==='deepseek'&&env.DEEPSEEK_API_KEY))
    if(!base||!model||!key)throw Error('请配置模型地址、模型 ID 和密钥，详见 web/GPT.md')
    const url=endpoint(base)+(responses?'/responses':'/chat/completions')
    return {model,responses,request:body=>post(url,key,body)}
}

// Only the action and its arguments cross the device boundary. Provider history
// stays in this generator, including encrypted reasoning or reasoning_content.
async function* conversation(prompt,{model,responses,request},history=[]){
    const input=history.flatMap(({question,answer})=>[
        {role:'user',content:question},{role:'assistant',content:answer}
    ])
    input.push({role:'user',content:prompt})
    if(!responses)input.unshift({role:'system',content:instructions})
    let remaining=10
    for(let turn=0;turn<10;turn++){
        let calls
        if(responses){
            const response=await request({model,input:[...input],tools:skyTools,parallel_tool_calls:false,
                store:false,include:['reasoning.encrypted_content'],instructions})
            if(response.status!=='completed')throw Error('响应未完成')
            calls=response.output.filter(item=>item.type==='function_call')
            if(!calls.length)return response.output.filter(item=>item.type==='message')
                .flatMap(item=>item.content.map(part=>part.text||part.refusal)).join('\n')
            input.push(...response.output)
        }else{
            const response=await request({model,messages:[...input],tools:chatTools})
            const choice=response.choices?.[0]
            if(choice?.finish_reason==='stop')return choice.message.content||choice.message.refusal||''
            if(choice?.finish_reason!=='tool_calls'||!choice.message.tool_calls?.length)throw Error('响应未完成')
            input.push(choice.message)
            calls=choice.message.tool_calls.map(call=>({...call.function,call_id:call.id}))
        }
        for(const call of calls){
            if(!remaining--)throw Error('达到动作上限')
            let args
            try{args=JSON.parse(call.arguments)}catch{args=null}
            const known=skyTools.some(t=>t.name===call.name)
            const result=known?yield {name:call.name,args}:{error:'unknown_tool'}
            const output=JSON.stringify(result)
            input.push(responses?{type:'function_call_output',call_id:call.call_id,output}:
                {role:'tool',tool_call_id:call.call_id,content:output})
        }
    }
    throw Error('达到调用轮数上限')
}

async function run(prompt,execute,config,history){
    const steps=conversation(prompt,config,history)
    let step=await steps.next()
    while(!step.done)step=await steps.next(await execute(step.value.name,step.value.args))
    return step.value
}

function client(env=process.env){
    const history=new ChatHistory()
    const send=transport(env)
    const ask=async(prompt,execute)=>{
        const turn=history.begin(prompt)
        const text=await send(turn.body,async(name,args)=>{
            const result=await execute(name,args)
            turn.record(name,args,result)
            return result
        })
        turn.finish(text)
        return text
    }
    ask.clear=()=>history.clear()
    return ask
}

function transport(env){
    if(!env.SKY_SERVER){
        const config=provider(env)
        return ({prompt,history},execute)=>run(prompt,execute,config,history)
    }
    const url=endpoint(env.SKY_SERVER)+'/v1/sky'
    const token=env.SKY_TOKEN
    if(!token)throw Error('请配置 SKY_TOKEN')
    return async(body,execute)=>{
        for(let i=0;i<=10;i++){
            const step=await post(url,token,body,110000)
            if(typeof step.text==='string')return step.text
            if(i===10||!step.cursor||!skyTools.some(t=>t.name===step.name))throw Error('无效的服务端动作')
            body={cursor:step.cursor,result:await execute(step.name,step.args)}
        }
    }
}

module.exports={skyTools,provider,conversation,client,run}
