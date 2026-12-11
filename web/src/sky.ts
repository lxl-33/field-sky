export type Star = [id:string, ra:number, dec:number, magnitude:number, chinese:string, english:string]
export type Catalog = {stars:Star[], lines:[number,number][], groups:Record<string,[start:number,count:number]>}
export type Site = {lat:number, lon:number}
export type Direction = {az:number, alt:number}
export const rad = Math.PI / 180
export const wrap = (x:number) => ((x % 360) + 360) % 360
export const clamp = (x:number, min:number, max:number) => Math.max(min, Math.min(max,x))
export function validSite(s:Site|null):s is Site {
    return !!s && Number.isFinite(s.lat) && Number.isFinite(s.lon) && Math.abs(s.lat)<=90 && Math.abs(s.lon)<=180
}
export function search(stars:Star[], query:string) {
    const normalize = (s:string) => s.toLowerCase().replace(/\s/g,'')
    const q=normalize(query)
    if (!q) return []
    const exact:Star[]=[], partial:Star[]=[]
    for (const star of stars) {
        const names=[star[0],star[4],star[5]].map(normalize)
        if (names.includes(q)) exact.push(star)
        else if (partial.length<12 && names.some(n=>n.includes(q))) partial.push(star)
    }
    return [...exact,...partial].slice(0,12)
}
// Precess equatorial J2000 directions to the mean equator of date (IAU 1976).
export function localFrame(site:Site, utc:number) {
    const days=utc/86400000-10957.5, t=days/36525
    const sidereal=wrap(280.46061837+360.98564736629*days+0.000387933*t*t+site.lon)*rad
    const zeta=(2306.2181*t+.30188*t*t+.017998*t**3)*rad/3600
    const z=(2306.2181*t+1.09468*t*t+.018203*t**3)*rad/3600
    const theta=(2004.3109*t-.42665*t*t-.041833*t**3)*rad/3600
    const phi=site.lat*rad
    return (ra:number,dec:number):Direction => {
        const a=ra*rad+zeta,d=dec*rad
        const x=Math.cos(theta)*Math.cos(d)*Math.cos(a)-Math.sin(theta)*Math.sin(d)
        const y=Math.cos(d)*Math.sin(a)
        const pole=Math.sin(theta)*Math.cos(d)*Math.cos(a)+Math.cos(theta)*Math.sin(d)
        const meridian=x*Math.cos(sidereal-z)+y*Math.sin(sidereal-z)
        const east=y*Math.cos(sidereal-z)-x*Math.sin(sidereal-z)
        const north=pole*Math.cos(phi)-meridian*Math.sin(phi)
        const up=pole*Math.sin(phi)+meridian*Math.cos(phi)
        return {az:wrap(Math.atan2(east,north)/rad),alt:Math.asin(clamp(up,-1,1))/rad}
    }
}
export function screenProject(view:Direction, roll:number, fov:number, w:number, h:number,equidistant=true) {
    const tilt=view.alt*rad, r=roll*rad
    const scale=Math.min(w,h)/(equidistant?fov*rad:2*Math.tan(fov*rad/2))
    return (p:Direction) => {
        const delta=(p.az-view.az)*rad, alt=p.alt*rad
        const right=Math.sin(delta)*Math.cos(alt)
        const forward=Math.cos(delta)*Math.cos(alt)
        const up=Math.sin(alt)*Math.cos(tilt)-forward*Math.sin(tilt)
        const depth=Math.sin(alt)*Math.sin(tilt)+forward*Math.cos(tilt)
        const x=right*Math.cos(r)+up*Math.sin(r), y=right*Math.sin(r)-up*Math.cos(r)
        if(equidistant){
            // Azimuthal equidistant: distance from the centre is the great-circle angle.
            const radius=Math.hypot(x,y)
            const angle=Math.atan2(radius,depth)
            const factor=radius>1e-10?scale*angle/radius:scale
            return {x:w/2+factor*x,y:h/2+factor*y,dx:x,dy:y,depth:angle<Math.PI-1e-8?1:-1}
        }
        return {x:w/2+scale*x/Math.max(.001,depth),y:h/2+scale*y/Math.max(.001,depth),depth,dx:x,dy:y}
    }
}
