import {Direction,rad,screenProject,wrap} from './sky.js'

type MapData={rows:[number,number,number,string][],edges:[number,number,number,number][]}
type Point=[number,number]
type Frame=(ra:number,dec:number)=>Direction

// Invert the J2000 to B1875 precession used by localFrame for the Roman table.
const t=-1.25
const zeta=(2306.2181*t+.30188*t*t+.017998*t*t*t)*rad/3600
const z=(2306.2181*t+1.09468*t*t+.018203*t*t*t)*rad/3600
const theta=(2004.3109*t-.42665*t*t-.041833*t*t*t)*rad/3600
function j2000(ra:number,dec:number):Point{
    const a=ra*rad-z,d=dec*rad
    const x=Math.cos(a)*Math.cos(d),y=Math.sin(a)*Math.cos(d)
    const u=x*Math.cos(theta)+Math.sin(d)*Math.sin(theta)
    const v=Math.sin(d)*Math.cos(theta)-x*Math.sin(theta)
    return [(Math.atan2(y,u)-zeta)/rad,Math.atan2(v,Math.hypot(u,y))/rad]
}
const axes=[j2000(0,0),j2000(90,0),j2000(0,90)]
export async function constellationMap(){
    const data:MapData=await (await fetch('boundaries.json')).json()
    const paths=data.edges.map(([a,b,c,d])=>{
        const n=Math.ceil(Math.hypot(c-a,d-b))
        return Array.from({length:n+1},(_,i)=>j2000(a+(c-a)*i/n,b+(d-b)*i/n))
    })
    function at(view:Direction,frame:Frame){
        const [x,y,z]=axes.map(axis=>{
            const p=frame(...axis)
            return Math.cos((view.az-p.az)*rad)*Math.cos(view.alt*rad)*Math.cos(p.alt*rad)+Math.sin(view.alt*rad)*Math.sin(p.alt*rad)
        })
        const ra=wrap(Math.atan2(y,x)/rad),dec=Math.atan2(z,Math.hypot(x,y))/rad
        return data.rows.find(([a,b,d])=>ra>=a&&ra<b&&dec>=d)?.[3]
    }
    function draw(ctx:CanvasRenderingContext2D,frame:Frame,project:ReturnType<typeof screenProject>,maxStep:number){
        ctx.save()
        ctx.strokeStyle='rgba(189,164,121,.65)'
        ctx.setLineDash([4,4])
        ctx.beginPath()
        for(const path of paths){
            let previous:ReturnType<typeof project>|undefined
            for(const point of path){
                const p=project(frame(...point))
                if(previous&&previous.depth>0&&p.depth>0&&Math.hypot(p.x-previous.x,p.y-previous.y)<maxStep)
                    ctx.lineTo(p.x,p.y)
                else ctx.moveTo(p.x,p.y)
                previous=p
            }
        }
        ctx.stroke()
        ctx.restore()
    }
    return {at,draw}
}
