// Run from the repository root with Node, librsvg and ImageMagick.
// Rebuild both halves in the same tangent planes as the sky renderer.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {registration} from '../../web/assets/js/art.js'
mkdirSync('build',{recursive:true})
const assets='web/assets/'
const theme=assets+'themes/classical/'
const manifest=JSON.parse(readFileSync(theme+'theme.json'))
const stars=new Map(JSON.parse(readFileSync(assets+'catalog.json')).stars.map(s=>[s[0],s.slice(1,3)]))
const rad=Math.PI/180
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
function project(hips){
    const {center}=registration(hips.map((h,i)=>[h,i===1?1:0,i===2?1:0,...stars.get('HIP '+h)]))
    const [x,y,z]=center,r=Math.hypot(x,y)
    return hip=>{
        const [a,d]=stars.get('HIP '+hip).map(n=>n*rad)
        const v=[Math.cos(a)*Math.cos(d),Math.sin(a)*Math.cos(d),Math.sin(d)]
        return [[y/r,-x/r,0],[x*z/r,y*z/r,-r]].map((axis,i)=>
            (i?470:512)+32*dot(axis,v)/dot(center,v)/rad)
    }
}

// Sample a Catmull-Rom spine through the stars at nearly constant arc intervals.
function spine(points){
    const result=[points[0]]
    for(let i=1;i<points.length;i++){
        const a=points[Math.max(0,i-2)],b=points[i-1],c=points[i],d=points[Math.min(i+1,points.length-1)]
        for(let j=1;j<=200;j++){
            const t=j/200
            const p=b.map((v,k)=>v+.5*t*((c[k]-a[k])+t*((2*a[k]-5*v+4*c[k]-d[k])+t*(3*(v-c[k])+d[k]-a[k]))))
            const last=result.at(-1)
            if(Math.hypot(p[0]-last[0],p[1]-last[1])>=3)result.push(p)
        }
    }
    return result
}
function draw(points,tail){
    const path=spine(points)
    const end=path.length-1
    function edge(i,t){
        const j=Math.min(end,Math.max(0,i)),[x,y]=path[j]
        const a=path[Math.max(j-3,0)],b=path[Math.min(j+3,end)]
        const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
        const width=tail?34*(1-j/end)**.74:24+10*Math.sin(j/end*1.8)
        return [x-t*Math.sin(angle)*width,y+t*Math.cos(angle)*width].map(n=>n.toFixed(1)).join(',')
    }
    let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">'
    // The body passes behind Ophiuchus between the catalogued segments.
    const from=tail?880:336,to=tail?987:176
    svg+=`<defs><linearGradient id="veil" gradientUnits="userSpaceOnUse" x1="${from}" x2="${to}" y1="0" y2="0">
      <stop stop-color="white"/><stop offset="1" stop-color="black"/>
    </linearGradient><mask id="fade"><rect width="1024" height="1024" fill="url(#veil)"/></mask></defs><g mask="url(#fade)">`
    const side=t=>path.map((_,i)=>edge(i,t))
    function band(a,b,fill){
        svg+='<polygon points="'+side(a).concat(side(b).reverse()).join(' ')+'" fill="'+fill+'"/>'
    }
    band(-1,1,'#151f21')
    band(-.96,.97,'#d9aa62')
    band(-.89,.79,'#172f32')
    band(-.8,.65,'#366360')
    band(-.66,.27,'#608b79')
    band(-.48,-.22,'#abc2a2')
    // Stagger overlapping rows of scales and taper them towards the tip.
    for(let i=end;i>=0;i-=3){
        for(let j=0;j<8;j++){
            const t=-.8+j*.195,k=i+j%2
            const shade=(i/3+j*2)%9<2?'#c7954b':'none'
            const d='M'+edge(k,t)+'Q'+edge(k+5,t+.1)+' '+edge(k,t+.195)
            svg+='<path d="'+d+'" stroke="#172729" stroke-width="2.2" fill="'+shade+'"/>'
            svg+='<path d="'+d+'" stroke="#e6d299" stroke-width=".85" fill="none"/>'
        }
        svg+='<path d="M'+edge(i,.78)+'L'+edge(i+1,.97)+'" stroke="#684526" stroke-width="1.5"/>'
    }
    if(!tail)svg+=`
    <g stroke="#251d18" stroke-width="3" stroke-linejoin="round">
      <path fill="#aa5539" d="M490 230 Q459 242 441 216 L423 211 L440 222 L433 238 L445 225 Q469 251 496 234Z"/>
      <path fill="#cfac67" d="M489 218 Q485 263 540 255 L586 241 Q608 197 560 152 Q535 127 508 168Z"/>
      <path fill="#48786a" d="M479 229 Q480 206 502 171 Q523 130 548 147 Q586 164 590 212 L570 234 Q528 246 489 236Z"/>
      <path fill="#234440" d="M484 231 Q517 219 550 220 L571 208 L561 229 Q528 244 489 236Z"/>
      <path fill="#86a587" d="M487 207 L507 166 L529 153 L540 169 L528 191 L506 195 Z"/>
      <path fill="#c3c59b" d="M501 179 L517 153 L538 146 L527 157Z"/>
      <path fill="#d7ad5c" d="M508 205 Q521 178 549 189 Q539 213 508 205Z"/>
      <ellipse fill="#edac39" cx="529" cy="196" rx="10" ry="11"/>
      <ellipse fill="#13171b" cx="529" cy="196" rx="3" ry="9"/>
      <circle fill="white" stroke="none" cx="526" cy="192" r="2.5"/>
      <path fill="none" stroke="#f1cf8e" d="M491 213 Q509 174 553 184 M491 242 Q530 258 557 236"/>
      <path fill="none" d="M489 235 Q526 245 566 222 M545 150 L554 168 L539 181 M554 168 L569 170 L575 193 L557 207 L545 202 M575 193 L588 204 M557 207 L564 221"/>
      <ellipse fill="#191912" cx="492" cy="218" rx="4" ry="2"/>
    </g>`
    return svg+'</g></svg>'
}
for(const tail of [false,true]){
    const hips=tail?[92946,88670,84880]:[77450,76276,79593]
    const xy=project(hips)
    const chain=tail?[84880,86263,86565,88048,88670,89962,90441,92946]:[77233,76276,77070,77622,77516,79593]
    const points=chain.map(xy)
    if(tail)points.unshift([995,635])
    else points.push([160,818])
    const file='figures/Ser'+(tail?'Tail':'')+'.webp'
    const plate=manifest.plates.find(p=>p.image===file)
    plate.anchors=hips.map((h,i)=>[h,...xy(h).map(n=>Number((n/1024).toFixed(7))),
        (tail?['尾尖','尾弯','尾根']:['头顶','颈弯','蛇身'])[i]])
    const source='build/'+(tail?'SerTail':'Ser')+'.svg'
    writeFileSync(source,draw(points,tail))
    execFileSync('rsvg-convert',[source,'-o',source+'.png'],{stdio:'inherit'})
    execFileSync('convert',[source+'.png','-quality','95',theme+file],{stdio:'inherit'})
}
writeFileSync(theme+'theme.json',JSON.stringify(manifest,null,2)+'\n')
