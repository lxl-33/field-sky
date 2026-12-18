type Turn={question:string,answer:string}
type ActionResult={state?:Record<string,unknown>,matches?:{id:string}[],error?:string}
const bytes=new TextEncoder()
function size(value:unknown){return bytes.encode(JSON.stringify(value)).length}

// Each page or terminal owns its own history. Never retain provider reasoning,
// API credentials, failed requests or the entire device state.
export class ChatHistory{
    private turns:Turn[]=[]
    private limit:number
    constructor(limit=10){
        this.limit=Number.isInteger(limit)?Math.max(0,Math.min(limit,20)):10
    }
    clear(){this.turns=[]}
    begin(prompt:string){
        const history=this.turns.slice()
        // Keep a contiguous suffix of complete turns under the gateway's 32 KiB limit.
        while(history.length&&size({prompt,history})>32000)history.shift()
        const actions:string[]=[]
        return {
            body:history.length?{prompt,history}:{prompt},
            record(name:string,args:unknown,value:unknown){
                const result=value as ActionResult
                if(!result||result.error||name==='sky_coordinates')return
                const targets=result.matches?.slice(0,5).map(item=>item.id)??result.state?.selected
                actions.push(JSON.stringify({name,args,targets}).slice(0,400))
            },
            finish:(text:string)=>{
                if(!this.limit||!text.trim())return
                const note=actions.length?'\n[当时的星图操作记录] '+actions.slice(-5).join(' '):''
                const answer=(text.length>3000?text.slice(0,3000)+'…':text)+note
                this.turns=[...this.turns,{question:prompt,answer}].slice(-this.limit)
            }
        }
    }
}
