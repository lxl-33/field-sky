// Run from the repository root with playwright-core and Chrome available.
// Bake the three horizons once so opening the picker never allocates a WebGL context.
const {chromium}=require('playwright-core')
const {writeFileSync}=require('node:fs')

async function render(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage()
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if(url.origin!=='http://localhost')return route.abort()
            if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
            return route.fulfill({path:'web/assets'+url.pathname})
        })
        await page.goto('http://localhost/')
        const previews=await page.evaluate(async()=>{
            const {loadTerrain}=await import('/js/terrain.js')
            const {localFrame,screenProject,clamp}=await import('/js/sky.js')
            const {landscape}=await import('/js/landscape.js')
            const {galaxyLayer}=await import('/js/galaxy.js')
            const {starColor,starStyle}=await import('/js/star-style.js')
            const {solarDirections}=await import('/js/solar.js')
            const {drawDisc,moonLight,discRadius}=await import('/js/discs.js')
            const {stars}=await (await fetch('/catalog.json')).json()
            const galaxy=galaxyLayer()
            const canvas=document.createElement('canvas')
            const w=canvas.width=900,h=canvas.height=252
            const ctx=canvas.getContext('2d')
            const scenes={
                yangtze:{az:119,alt:1,fov:24,lat:30,time:Date.UTC(2026,1,15,11),light:.95,sky:['#223961','#696e96','#f2b090']},
                cabin:{az:177,alt:1,fov:18,lat:23,time:Date.UTC(2026,3,15,16),light:.56,sky:['#08142c','#173963','#55829a']},
                prairie:{az:72,alt:2.6,fov:24,lat:43,time:Date.UTC(2026,1,3,12),light:.88,sky:['#213365','#617aac','#c5b3c9']}
            }
            const output={}
            for(const [name,view] of Object.entries(scenes)){
                const {fov,lat,time,light,sky}=view
                const site={lat,lon:118}
                const frame=localFrame(site,time)
                const project=screenProject(view,0,fov,w,h)
                const horizon=project({az:view.az,alt:0}).y
                const dusk=ctx.createLinearGradient(0,0,0,horizon)
                dusk.addColorStop(0,sky[0])
                dusk.addColorStop(.62,sky[1])
                dusk.addColorStop(1,sky[2])
                ctx.fillStyle=dusk
                ctx.fillRect(0,0,w,h)
                if(name==='yangtze'){
                    const glow=ctx.createRadialGradient(715,147,0,715,147,252)
                    glow.addColorStop(0,'#ffb967ac')
                    glow.addColorStop(1,'#ff874600')
                    ctx.fillStyle=glow
                    ctx.fillRect(0,0,w,h)
                }
                galaxy(ctx,frame,landscape(view,fov,w,h,true).ray,w,h,1-light)
                for(const [id,ra,dec,magnitude] of stars){
                    const {x,y}=project(frame(ra,dec))
                    if(x<0||x>w||y<0||y>=horizon)continue
                    const {alpha,radius}=starStyle(magnitude,.9)
                    ctx.fillStyle='rgb('+starColor(id)+')'
                    ctx.globalAlpha=clamp(alpha*2*(1-y/horizon)*(1.55-light),0,1)
                    ctx.beginPath()
                    ctx.arc(x,y,radius,0,Math.PI*2)
                    ctx.fill()
                }
                ctx.globalAlpha=1
                if(name==='prairie'){
                    const positions=solarDirections(site,time)
                    const moon=positions.get('Moon')
                    const {x,y}=project(moon)
                    drawDisc(ctx,x,y,discRadius('Moon',fov,.74),moonLight(moon,positions.get('Sun'),project))
                }
                const terrain=await loadTerrain(name)
                terrain(ctx,view,fov,w,h,true,light)
                output[name]=canvas.toDataURL('image/webp',.9).split(',')[1]
            }
            return output
        })
        for(const [name,data] of Object.entries(previews)){
            writeFileSync('web/assets/terrain/preview-'+name+'.webp',Buffer.from(data,'base64'))
        }
    }finally{await browser.close()}
}
render().catch(error=>{console.error(error);process.exitCode=1})
