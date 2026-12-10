import type { Star } from './sky.js'

const english = {
    timeStep:'Step',minute:'1 minute',tenMinutes:'10 minutes',hour:'1 hour',sixHours:'6 hours',day:'1 day',backward:'Backward',forward:'Forward',holdStep:'Tap once or hold to repeat',
    art:'Sky art', time:'Observing time', localTime:'Local date and time', scrub:'Drag through time · 24 hours per width', live:'Back to now',
    limit: 'Faintest visible magnitude', fewer: 'brightest only', more: 'all catalog stars', filtered: 'Hidden by star filter', brightness: 'Brightness', appName: 'Field Sky', sky: 'Live sky map', place: 'Observing site',
    search: 'Search objects', placeholder: 'Search by name or HIP number',
    freeView: 'Explore the sky', follow: 'Follow phone', night: 'Red light', lines: 'Star lines',
    lat: 'Latitude (north is positive)', lon: 'Longitude (east is positive)',
    gps: 'Use GPS', useSite: 'Use this location', manual: 'Enter your coordinates manually.',
    gpsTimeout: 'GPS timed out. Enter your coordinates manually.',
    gpsUnavailable: 'GPS is unavailable. Enter your coordinates manually.',
    gpsWaiting: 'Waiting for a GPS fix…', gpsPermission: 'Enter coordinates or allow precise location.',
    gpsOff: 'GPS is off.', noSensor: 'Orientation sensor unavailable. Drag to explore.',
    drag: 'Drag the sky map to explore.', calibrate: 'Move away from metal and move the phone in a figure eight to calibrate the compass.',
    noResults: 'No match in the offline catalog', north: 'N', east: 'E', south: 'S', west: 'W',
    azimuth: 'Azimuth', altitude: 'Altitude', below: 'Below the horizon', loadError: 'Could not load the sky map'
}
type Messages = typeof english
export type MessageKey = keyof Messages
const chinese: Messages = {
    timeStep:'每步',minute:'1 分钟',tenMinutes:'10 分钟',hour:'1 小时',sixHours:'6 小时',day:'1 天',backward:'后退',forward:'前进',holdStep:'点按一步，长按连续调整',
    art:'星座插画',time:'观测时间',localTime:'本地日期和时间',scrub:'左右拖动时间轴 · 一屏 24 小时',live:'回到现在',
    limit: '最暗可见星等', fewer: '仅最亮恒星', more: '全部恒星', filtered: '已被星等设置隐藏', brightness: '亮度', appName: '野外星图', sky: '实时星图', place: '观测地点', search: '搜索天体', placeholder: '搜索天体名称或 HIP 编号',
    freeView: '自由观测', follow: '举机跟随', night: '红光', lines: '星座线', lat: '纬度（北纬为正）', lon: '经度（东经为正）',
    gps: '卫星定位', useSite: '使用此地点', manual: '请手动输入经纬度。', gpsTimeout: '卫星定位超时，请手动输入地点。',
    gpsUnavailable: '卫星定位不可用，请手动输入地点。', gpsWaiting: '正在获取卫星定位…', gpsPermission: '请手动输入地点，或授予精确位置权限。',
    gpsOff: '卫星定位已关闭。', noSensor: '方向传感器不可用，请拖动星图。', drag: '当前设备可拖动星图找星。',
    calibrate: '罗盘精度低，请远离金属并做 8 字校准。', noResults: '离线星表中未找到', north: '北', east: '东', south: '南', west: '西',
    azimuth: '方位', altitude: '高度', below: '地平线下', loadError: '星图加载失败'
}
const supported: Record<string, {tag:string, messages:Messages, name:(s:Star)=>string}> = {
    en: {tag:'en', messages:english, name:s=>s[5]||s[0]},
    zh: {tag:'zh-Hans', messages:chinese, name:s=>s[4]||s[5]||s[0]}
}
export function language(preferences:readonly string[]) {
    for(const tag of preferences){
        const code=tag.toLowerCase().split('-')[0]
        if(Object.hasOwnProperty.call(supported,code))return supported[code]
    }
    return supported.en
}
