import {clamp,type Star} from './sky.js'
import {starColor} from './star-style.js'

// Observe the actual drawing passes, including faint stars at the screen
// edges. Never infer uniqueness from a selection or a centre hit test.
export function starLens(){
    type Point={star:Star,x:number,y:number}
    let count=0,width=0,height=0,diameter=0
    let first:Point|undefined,only:Point|undefined
    let since=0,last=0,target=0,amount=0,r=0
    const delay=180
    function begin(w:number,h:number,fraction:number){
        count=0;first=undefined
        width=w;height=h;diameter=Math.min(w,h)*fraction
    }
    function add(star:Star,x:number,y:number,margin=1){
        if(x< -margin||x>width+margin||y< -margin||y>height+margin)return
        if(++count===1)first={star,x,y}
    }
    function reset(){
        only=undefined
        target=amount=r=0
    }
    function finish(now:number,complete:boolean,reduced=false){
        if(!complete||count!==1||!first){reset();return}
        if(first.star[0]!==only?.star[0]){
            reset()
            since=now
        }
        only=first
        const t=reduced?1:1-Math.exp(-clamp(now-last,0,60)/65)
        last=now
        amount+=t*(target-amount)
        if(Math.abs(amount-target)<.002)amount=target
        r=diameter*.5*amount*amount*(3-2*amount)
    }
    function adjust(factor:number,now:number){
        if(!only||factor>=1&&target===0)return false
        // Wait for a stable ID, then require further outward motion. Three
        // doublings of finger distance at the default gain span the full disc.
        if(now-since>=delay)target=clamp(target-Math.log2(factor)/1.5,0,1)
        return true
    }
    function draw(ctx:CanvasRenderingContext2D,intensity:number){
        if(!only||r<=1)return
        const {star,x,y}=only
        const rgb=starColor(star[6],0,0,intensity)
        ctx.save()
        ctx.globalAlpha=clamp((r-1)/5,0,1)
        const light=ctx.createRadialGradient(x,y,0,x,y,r*1.6)
        const channels=rgb.split(',').map(Number)
        const tint=(k:number)=>'rgb('+channels.map(v=>Math.round(v*k)).join(',')+')'
        light.addColorStop(0,tint(1.12))
        light.addColorStop(.32,tint(1))
        light.addColorStop(.53,tint(.9))
        light.addColorStop(.605,tint(.74))
        light.addColorStop(.625,tint(.59))
        light.addColorStop(.63,'rgba('+rgb+',.26)')
        light.addColorStop(.75,'rgba('+rgb+',.09)')
        light.addColorStop(1,'rgba('+rgb+',0)')
        ctx.fillStyle=light
        ctx.fillRect(x-r*1.6,y-r*1.6,r*3.2,r*3.2)
        ctx.restore()
    }
    function status(zh:boolean,now:number){
        if(!only)return zh?'视野内 '+count+' 颗恒星':count+(count===1?' star':' stars')+' in view'
        if(now-since<delay)return zh?'正在确认星点':'Checking star'
        if(target>=1)return zh?'仅 1 颗 · 已达上限':'One star · Maximum zoom'
        return zh?'仅 1 颗 · 可继续放大':'One star · Zoom in to enlarge'
    }
    const hit=(x:number,y:number)=>only&&r>=6&&Math.hypot(x-only.x,y-only.y)<=r?only.star:undefined
    return {begin,add,finish,draw,hit,adjust,status,reset,radius:(id:string)=>only?.star[0]===id?r:0,
        get single(){return !!only},animating:(now:number)=>!!only&&(now-since<delay||amount!==target)}
}
