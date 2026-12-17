import {search, type Star} from './sky.js'
import {maxRate} from './clock.js'

type Field={type:'string'|'boolean'|'number'|'integer',minimum?:number,maximum?:number}
function tool(name:string,description:string,properties:Record<string,Field>={}){
    return {type:'function',name,description,strict:true,parameters:{
        type:'object',properties,required:Object.keys(properties),additionalProperties:false
    }}
}
export const skyTools=[
    tool('sky_state','读取当前视角、视场范围、选择、观测时间和倍速。未设置地点时不可推断当地可见性。'),
    tool('sky_search','按中文、英文或 HIP 编号搜索本地星表。',{query:{type:'string'}}),
    tool('sky_center','居中搜索结果，必须使用返回的准确 id。会退出跟随。',{id:{type:'string'}}),
    tool('sky_view','设置方位角（北0东90）、高度角和视场角，单位为度。先读取状态以保留未指定的值。',{
        azimuth:{type:'number',minimum:0,maximum:360},altitude:{type:'number',minimum:-90,maximum:90},fov:{type:'number'}
    }),
    tool('sky_night','开启或关闭红光夜视。',{on:{type:'boolean'}}),
    tool('sky_speed','设置整数倍速，0 暂停，1 正常流逝。',{rate:{type:'integer',minimum:0,maximum:maxRate}}),
    tool('sky_live','将观测时间恢复到现在，倍速恢复为 1。')
]

type Controls={
    enabled:(id:string)=>boolean
    targets:Map<string,Star>
    state:()=>{minFov:number,maxFov:number}
    center:(s:Star)=>void
    view:(az:number,alt:number,fov:number)=>void
    night:(on:boolean)=>void
    speed:(rate:number)=>void
    live:()=>void
}
function valid(field:Field,value:unknown){
    if(field.type==='string')return typeof value==='string'&&value.trim().length>0&&value.length<=100
    if(field.type==='boolean')return typeof value==='boolean'
    return typeof value==='number'&&Number.isFinite(value)&&(field.type!=='integer'||Number.isInteger(value))
        &&value>=(field.minimum??-Infinity)&&value<=(field.maximum??Infinity)
}

export function skyController(c:Controls){
    return (name:string,args:Record<string,unknown>)=>{
        const schema=skyTools.find(t=>t.name===name)?.parameters
        if(!schema)return {error:'unknown_tool'}
        if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).length!==schema.required.length||
            !schema.required.every(k=>Object.hasOwn(args,k)&&valid(schema.properties[k],args[k])))
            return {error:'invalid_arguments'}
        const feature=({sky_search:'search',sky_center:'search',sky_speed:'speed',sky_live:'time',sky_night:'night'} as Record<string,string>)[name]
        if(feature&&!c.enabled(feature))return {error:'feature_disabled',feature}
        switch(name){
            case 'sky_search':
                return {matches:search([...c.targets.values()],args.query as string).map(([id,,,,zh,en])=>({id,zh,en}))}
            case 'sky_center': {
                const star=c.targets.get(args.id as string)
                if(!star)return {error:'unknown_target'}
                c.center(star)
                break
            }
            case 'sky_view': {
                const {minFov,maxFov}=c.state(), fov=args.fov as number
                if(fov<minFov||fov>maxFov)return {error:'invalid_fov',minFov,maxFov}
                c.view(args.azimuth as number,args.altitude as number,fov)
                break
            }
            case 'sky_night': c.night(args.on as boolean);break
            case 'sky_speed': c.speed(args.rate as number);break
            case 'sky_live': c.live();break
        }
        return {state:c.state()}
    }
}
