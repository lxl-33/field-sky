import {renderReply} from './chat-markdown.js'
import type {language} from './i18n.js'
import type {skyController} from './sky-tools.js'

declare global {interface Window {fieldSkyTool?:ReturnType<typeof skyController>}}
type Reply={id:number,status:number,step?:{text?:string,name:string,args:Record<string,unknown>,cursor:string}}
let sequence=0
function request(body:unknown){
    return new Promise<Reply>(resolve=>{
        const id=++sequence
        const timer=setTimeout(()=>finish({id,status:0}),115000)
        function finish(reply:Reply){
            clearTimeout(timer)
            window.removeEventListener('skyChatReply',receive)
            resolve(reply)
        }
        function receive(event:Event){
            const reply=(event as CustomEvent<Reply>).detail
            if(reply.id===id)finish(reply)
        }
        window.addEventListener('skyChatReply',receive)
        try{window.FieldSky!.chatStep!(id,JSON.stringify(body))}
        catch{finish({id,status:0})}
    })
}

export function setupChat(msg:ReturnType<typeof language>['messages']){
    const form=document.querySelector<HTMLFormElement>('#chat-form')!
    const input=document.querySelector<HTMLInputElement>('#chat-input')!
    const button=form.querySelector('button')!
    const log=document.getElementById('chat-log')!
    input.placeholder=msg.chatHint
    input.setAttribute('aria-label',msg.aiChat)
    async function ask(prompt:string){
        let body:unknown={prompt}
        for(let i=0;i<=10;i++){
            const {status,step}=await request(body)
            if(status===0||status===401)return msg.chatOffline
            if(status===503)return msg.chatSetup
            if(status!==200||!step)return msg.chatFailed
            if(typeof step.text==='string')return step.text
            if(document.hidden)return msg.chatPaused
            if(i===10||!step.cursor||!window.fieldSkyTool)return msg.chatFailed
            body={cursor:step.cursor,result:window.fieldSkyTool(step.name,step.args)}
        }
        return msg.chatFailed
    }
    // Fit the latest turn to the sky, retaining earlier turns above the scroll position.
    function revealLatest(){
        const latest=log.lastElementChild
        if(!latest||!log.clientHeight)return
        log.style.height=Math.ceil(latest.getBoundingClientRect().height)+'px'
        log.scrollTop+=latest.getBoundingClientRect().top-log.getBoundingClientRect().top
    }
    const resize=new ResizeObserver(revealLatest)
    form.onsubmit=async event=>{
        event.preventDefault()
        const prompt=input.value.trim()
        if(!prompt||button.disabled)return
        button.disabled=true
        input.value=''
        input.placeholder=msg.chatNext
        input.blur()
        const question=document.createElement('p'),answer=document.createElement('div')
        question.className='question'
        question.textContent=prompt
        answer.className='answer'
        answer.textContent=msg.chatThinking
        const turn=document.createElement('article')
        turn.append(question,answer)
        log.append(turn)
        while(log.children.length>21)log.children[1].remove()
        resize.disconnect()
        resize.observe(turn)
        revealLatest()
        try{renderReply(answer,await ask(prompt))}
        catch{answer.textContent=msg.chatFailed}
        finally{
            button.disabled=false
            revealLatest()
        }
    }
}
