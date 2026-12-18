// Run from the repository root. The frame positions the corners and any
// nonstellar supports. Every real line star has its own vertex.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registration} from '../../web/assets/js/art.js'
import {localFrame,rad,screenProject} from '../../web/assets/js/sky.js'

const read=path=>JSON.parse(readFileSync('web/assets/'+path+'.json'))
const catalog=read('catalog')
const stars=new Map(catalog.stars.map(([name,a,d])=>[+name.slice(4),[a,d]]))
const frame=localFrame({lat:42,lon:118},Date.UTC(2026,11,15,17))
const area=([a,b,c])=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const landmarks={
    Boo:[[73555,'head'],[74666,'crook arm'],[71075,'mantle at shoulder'],
        [71795,'trailing sandal'],[67459,'forward sandal']],
    Dra:[[85670,'eye'],[87833,'horn root'],[68756,'tail bend at Thuban'],[56211,'tail tip']],
    UMa:[[67301,'nose'],[65378,'eye'],[62956,'neck'],[59774,'shoulder'],
        [41704,'rump'],[50372,'forepaw'],[44471,'hind paw']],
    UMi:[[11767,'forepaw'],[85822,'wrist'],[82080,'elbow'],[77055,'shoulder'],
        [79822,'flank'],[72607,'back'],[75097,'upper rump']],
    Cnc:[[44066,'left pincer'],[43103,'right pincer'],[40526,'left rear leg'],
        [40843,'right rear leg'],[42911,'left carapace'],[42806,'right carapace']]
}
const classicalLandmarks={
    ...landmarks,
    Boo:[[73555,'head'],[74666,'crook hand'],[71075,'cloaked shoulder'],
        [71795,'trailing sandal'],[67459,'leading sandal'],[69673,'golden knee clasp'],[67927,'cloak hem']],
    CMi:[[37279,'haunch'],[36188,'ear base']],
    CMa:[[32349,'gold collar'],[33160,'crown'],[34045,'ear tip'],[35904,'tail tip'],
        [30324,'raised forepaw'],[30122,'lowered forepaw'],[32759,'hind paw']]
}
for(const theme of ['classical','moonlight']){
    const {plates}=read('themes/'+theme+'/theme')
    for(const [id,expected] of Object.entries(theme==='classical'?classicalLandmarks:landmarks)){
        const {anchors,triangles,frame:axes}=plates.find(p=>p.id===id)
        const [start,count]=catalog.groups[id]
        const hips=new Set(catalog.lines.slice(start,start+count).flat())
        const key=theme+'/'+id
        // Canis Minor needs a third star to set the frame, outside its single segment.
        const vertices=[...anchors.keys()].filter(i=>anchors[i][3]!=='registration reference')
        assert.deepEqual(new Set(vertices.map(i=>anchors[i][0]).filter(Boolean)),hips,key)
        const supports=anchors.filter(([hip,,,role])=>!hip&&role)
        assert.equal(supports.length,key==='classical/Boo'?5:0,key)
        assert.equal(vertices.length,hips.size+4+supports.length,key)
        assert.deepEqual(new Set(triangles.flat()),new Set(vertices),key)
        if(id==='CMi'){
            assert.deepEqual(axes.map(a=>a[0]),[37279,36188,36723],key+' frame')
            assert.equal(anchors.length,vertices.length+1,key)
            const [hip,head]=expected.map(([h])=>anchors.find(a=>a[0]===h))
            assert.ok(hip[1]<head[1]&&hip[2]>head[2],key+' leap')
        }else assert.equal(anchors.length,vertices.length,key)
        for(const [hip,role] of expected)assert.equal(anchors.find(a=>a[0]===hip)[3],role,key)
        if(id==='UMa'||id==='UMi')assert.ok(anchors.every(a=>!a[3].includes('tail')),key)
        if(id==='UMi'){
            // The cub is walking in the source image. Polaris marks the planted paw.
            const [paw,wrist,elbow,shoulder]=expected.slice(0,4).map(([hip])=>anchors.find(a=>a[0]===hip))
            assert.ok(paw[2]>wrist[2]&&wrist[2]>elbow[2]&&elbow[2]>shoulder[2],key+' foreleg')
        }
        if(id==='CMa'){
            const [collar,head,ear,tail,raised,lowered,hind]=expected.map(([hip])=>anchors.find(a=>a[0]===hip))
            assert.ok(head[2]<ear[2]&&ear[2]<collar[2]&&collar[2]<raised[2]&&raised[2]<lowered[2],key+' leap')
            assert.ok(tail[1]<hind[1]&&hind[1]<lowered[1]&&lowered[1]<raised[1],key+' paws')
        }
        if(id==='Boo'){
            const [head,arm,shoulder,back,front]=expected.map(([hip])=>anchors.find(a=>a[0]===hip))
            // Measured on the forehead (classical) and temple (moonlight).
            const [x,y]=theme==='classical'?[.422,.057]:[.373,.093]
            assert.ok(Math.hypot(head[1]-x,head[2]-y)<.02,key+' HIP 73555 inside head')
            assert.ok(anchors.every(([h,,y])=>!h||h===73555||head[2]<y),key+' head at kite tip')
            assert.ok(arm[1]<head[1]&&head[1]<shoulder[1],key+' head between arms')
            assert.ok(back[1]<front[1]&&Math.min(back[2],front[2])>.8,key+' sandals')
            if(theme==='classical'){
                // The clasp centre was measured on the padded 1302 px texture.
                const [,u,v]=anchors.find(([hip])=>hip===69673)
                assert.ok(Math.hypot(u*1302-724,v*1302-925)<1,key+' Arcturus on clasp')
                // Project the rim in the same frame as the clasp centre.
                assert.deepEqual(axes[0].slice(0,3),[69673,u,v],key+' clasp origin')
                const knee=anchors.findIndex(([h])=>h===69673)
                const fan=triangles.filter(tri=>tri.includes(knee))
                assert.equal(fan.length,4,key+' clasp rim')
                assert.ok(fan.flat().every(i=>i===knee||anchors[i][3]==='clasp support'),key+' clasp supports')
                // The old edge between the rear foot and cloak hem crossed the shin.
                const seams=triangles.map(tri=>tri.map(i=>anchors[i][0]))
                assert.ok(!seams.some(t=>t.includes(71795)&&t.includes(67927)),key+' continuous shin')
            }
        }
        // Older moonlight plates derive the tangent plane from all their stars.
        if(key!=='moonlight/Boo')assert.equal(axes.length,3,key)
        const refs=axes??anchors.filter(([hip])=>hip)
        const {ray}=registration(refs.map(([hip,x,y])=>[hip,x,y,...stars.get(hip)]))
        if(id==='Cnc'){
            // In the upright texture each fork joins one claw and the leg on the same side.
            const byRole=new Map(anchors.map(([,x,y,role])=>[role,{x,y}]))
            for(const [side,sign] of [['left',-1],['right',1]]){
                const [claw,shell,leg]=['pincer','carapace','rear leg'].map(part=>byRole.get(side+' '+part))
                assert.ok(claw.y<shell.y&&shell.y<leg.y,key+' '+side+' fork')
                assert.ok(sign*(shell.x-.5)>0&&[claw,leg].every(p=>sign*(p.x-shell.x)>0),key+' '+side+' limbs')
            }
            // The claws face east (left with north up), independent of camera roll.
            const [x,y]=ray([.5,.5]),top=ray([.5,0])
            const [dx,dy,dz]=ray([.5,1]).map((v,i)=>top[i]-v)
            assert.ok(x*dy-y*dx>.97*Math.hypot(x,y)*Math.hypot(dx,dy,dz),key+' claw direction')
        }
        function direction(u,v){
            const [x,y,z]=ray([u,v])
            return frame(Math.atan2(y,x)/rad,Math.atan2(z,Math.hypot(x,y))/rad)
        }
        const center=direction(.5,.5)
        const coords=anchors.map(([,x,y])=>({x,y}))
        const nodes=anchors.map(([hip,u,v])=>hip?frame(...stars.get(hip)):direction(u,v))
        const areas=triangles.map(indices=>area(indices.map(i=>coords[i])))
        // Overlaps can survive a per-triangle orientation check.
        const [a,b,c,d]=anchors.flatMap(([hip,,,role],i)=>hip||role?[]:[coords[i]])
        const coverage=Math.abs(area([a,b,c]))+Math.abs(area([a,c,d]))
        assert.ok(coverage>=2-1e-8,key+' full texture')
        assert.ok(Math.abs(areas.reduce((s,v)=>s+Math.abs(v),0)-coverage)<1e-8,key)
        for(const fixed of [true,false])for(const offset of [0,12,-12])for(const fov of [25,50,85]){
            const project=screenProject({...center,az:center.az+offset},0,fov,1080,2400,fixed)
            const dest=nodes.map(project)
            for(const [i,tri] of triangles.entries()){
                assert.ok(area(tri.map(j=>dest[j]))*areas[i]>0,key+' folded at '+tri)
            }
        }
        console.log(key,hips.size,'stars,',triangles.length,'triangles, 18 views')
    }
}
