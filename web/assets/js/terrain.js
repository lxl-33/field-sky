import { rad } from './sky.js';
// One full turn, with equal angular scale on both axes. All ridges are periodic.
function prairie(cabin) {
    const image = document.createElement('canvas');
    image.width = 4096;
    image.height = 512;
    const ctx = image.getContext('2d');
    const horizon = 128;
    const tau = Math.PI * 2;
    function hill(x, layer) {
        const a = x * tau / image.width;
        return horizon - 22 + layer * 24 + 10 * Math.sin(a * 5 + layer) + 5 * Math.sin(a * 12 - layer) + 3 * Math.cos(a * 21 + layer);
    }
    function ridge(layer, top, bottom) {
        const fill = ctx.createLinearGradient(0, horizon - 20 + layer * 24, 0, horizon + 75 + layer * 55);
        fill.addColorStop(0, top);
        fill.addColorStop(1, bottom);
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (let x = 0; x <= image.width; x += 2)
            ctx.lineTo(x, hill(x, layer));
        ctx.lineTo(image.width, image.height);
        ctx.lineTo(0, image.height);
        ctx.fill();
    }
    ridge(0, '#536376', '#334652');
    ridge(1, '#344e50', '#223738');
    ridge(2, '#3d5646', '#172d2b');
    if (cabin)
        drawCabin(ctx, 2180, hill(2180, 2) + 12);
    ridge(3, '#2a4236', '#0c1b20');
    // Fixed seed keeps the grass still as the camera moves.
    let seed = 19;
    function random() {
        seed = seed * 16807 % 2147483647;
        return seed / 2147483647;
    }
    for (let i = 0; i < 15000; i++) {
        const x = random() * image.width;
        const z = random();
        const y = hill(x, 3) + z * 185;
        const h = (2 + z * 13) * random();
        ctx.strokeStyle = i % 3 ? '#08191d' : '#91a46c';
        ctx.globalAlpha = .32 * (1 - z);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + h * .45, y - h);
        ctx.stroke();
    }
    return image;
}
function drawCabin(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    function shape(color, ...points) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2)
            ctx.lineTo(points[i], points[i + 1]);
        ctx.fill();
    }
    ctx.save();
    ctx.scale(1, .15);
    const shadow = ctx.createRadialGradient(0, 0, 20, 0, 0, 85);
    shadow.addColorStop(0, '#091716');
    shadow.addColorStop(1, '#09171600');
    ctx.fillStyle = shadow;
    ctx.fillRect(-85, -85, 170, 170);
    ctx.restore();
    shape('#392c2a', -54, 2, -54, -36, -29, -61, -4, -36, -4, 4);
    shape('#201f22', -4, 4, -4, -36, 53, -40, 53, -2);
    for (let i = 0; i < 9; i++) {
        const t = -34 + i * 4;
        shape('#15191c88', -54, t, 53, t - 3, 53, t - 2, -54, t + 1);
    }
    ctx.fillStyle = '#141b22';
    ctx.fillRect(19, -81, 9, 15);
    ctx.fillRect(17, -84, 13, 4);
    shape('#101923', -62, -34, -29, -67, 34, -67, 62, -38, -2, -33, -29, -60, -58, -31);
    shape('#35404a', -29, -67, 34, -67, 62, -38, -2, -36);
    shape('#68717a', -62, -34, -29, -68, 34, -68, -29, -65);
    ctx.fillStyle = '#171b1c';
    ctx.fillRect(-37, -26, 14, 28);
    for (const left of [-50, 6, 33]) {
        const top = left < 0 ? -24 : -26;
        const width = left < 0 ? 8 : 12;
        ctx.fillStyle = '#100f13';
        ctx.fillRect(left - 2, top - 2, width + 4, 16);
        ctx.shadowColor = '#ff963b';
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#ffbd62';
        ctx.fillRect(left, top, width, 12);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#613821';
        ctx.fillRect(left + width / 2, top, 1, 12);
        ctx.fillRect(left, top + 5, width, 1);
    }
    ctx.restore();
}
export async function loadTerrain(name) {
    const image = prairie(name === 'cabin');
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
    const program = gl.createProgram();
    function shader(type, source) {
        const part = gl.createShader(type);
        gl.shaderSource(part, source);
        gl.compileShader(part);
        if (!gl.getShaderParameter(part, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(part));
        gl.attachShader(program, part);
    }
    shader(gl.VERTEX_SHADER, 'attribute vec2 point; void main(){ gl_Position=vec4(point,0.,1.); }');
    shader(gl.FRAGMENT_SHADER, `
        precision highp float;
        uniform sampler2D terrain;
        uniform vec2 size;
        uniform vec2 view;
        uniform float focal;
        uniform bool equidistant;
        uniform float light;
        void main(){
            vec2 uv=(gl_FragCoord.xy-size*.5)/focal;
            float angle=length(uv);
            float depth=1.;
            if(equidistant){
                depth=cos(angle);
                uv*=angle>0.?sin(angle)/angle:1.;
            }
            float forward=depth*cos(view.y)-uv.y*sin(view.y);
            float up=depth*sin(view.y)+uv.y*cos(view.y);
            float altitude=atan(up,length(vec2(forward,uv.x)));
            float azimuth=view.x+atan(uv.x,forward);
            float x=azimuth/6.28318531;
            // The lower edge is solid, so clamp the featureless nadir.
            float y=.25-altitude*8./6.28318531;
            if(y<0.)discard;
            vec4 pixel=texture2D(terrain,vec2(x,y));
            // Warm window light stays bright after sunset.
            float glow=smoothstep(.38,.85,pixel.r-pixel.b);
            gl_FragColor=vec4(pixel.rgb*mix(light,1.,glow),pixel.a);
        }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, 'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    const uniform = (key) => gl.getUniformLocation(program, key);
    return (ctx, view, fov, w, h, equidistant, day) => {
        if (canvas.width !== ctx.canvas.width || canvas.height !== ctx.canvas.height) {
            canvas.width = ctx.canvas.width;
            canvas.height = ctx.canvas.height;
            gl.viewport(0, 0, canvas.width, canvas.height);
        }
        gl.uniform2f(uniform('size'), canvas.width, canvas.height);
        gl.uniform2f(uniform('view'), view.az * rad, view.alt * rad);
        gl.uniform1i(uniform('equidistant'), Number(equidistant));
        gl.uniform1f(uniform('light'), .62 + .38 * day);
        gl.uniform1f(uniform('focal'), Math.min(canvas.width, canvas.height) / (equidistant ? fov * rad : 2 * Math.tan(fov * rad / 2)));
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ctx.drawImage(canvas, 0, 0, w, h);
    };
}
