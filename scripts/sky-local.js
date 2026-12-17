const el=id=>document.getElementById(id)
function fields(){
    el('base').required=el('type').value==='chat'
    el('base').disabled=!el('base').required
    el('address').hidden=!el('base').required
}
el('type').onchange=fields
function showSky(info){
    el('type').value=info.type
    el('model').value=info.model
    el('base').value=info.base
    fields()
    el('current').textContent='寻星　/　'+info.model
    el('workspace').hidden=false
    el('settings').hidden=true
    el('back').hidden=false
    if(!el('sky').src)el('sky').src='/sky/index.html'
}
async function status(){
    const info=await (await fetch('/status')).json()
    if(info)showSky(info)
}
el('edit').onclick=()=>{
    el('workspace').hidden=true
    el('settings').hidden=false
    el('notice').textContent=''
}
el('back').onclick=()=>{el('key').value='';status()}
const post=(url,data)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
el('save').onsubmit=async event=>{
    event.preventDefault()
    try{
        const values=Object.fromEntries(['type','base','model','key'].map(id=>[id,el(id).value.trim()]))
        const response=await post('/save',values)
        if(!response.ok)throw Error()
        el('key').value=''
        el('reply').textContent='配置已保存。首次发送指令将验证模型连接。'
        await status()
    }catch{el('notice').textContent='保存失败，请检查模型、密钥及接口根地址。远程地址需使用 HTTPS。'}
}
el('ask').onsubmit=async event=>{
    event.preventDefault()
    const button=el('ask').querySelector('button')
    if(button.disabled)return
    button.disabled=el('edit').disabled=true
    try{
        const execute=el('sky').contentWindow.fieldSkyTool
        if(!execute)throw Error('星图尚未就绪，请稍后再试并确认已启用 skyTools。')
        let body={prompt:el('prompt').value}
        el('reply').textContent='正在请求模型…'
        for(let i=0;i<=10;i++){
            const response=await post('/step',body)
            if(!response.ok)throw Error('请求失败（'+response.status+'），请检查模型 ID、密钥、网络和工具调用支持。')
            const step=await response.json()
            if(typeof step.text==='string'){
                el('reply').textContent=step.text
                el('prompt').value=''
                return
            }
            body={cursor:step.cursor,result:execute(step.name,step.args)}
        }
    }catch(error){el('reply').textContent=error.message}
    finally{button.disabled=el('edit').disabled=false}
}
fields()
status()
