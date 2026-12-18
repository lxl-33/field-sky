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
    ridge(3, '#2a4236', '#0c1b20');
    // Fixed seed keeps the grass still as the camera moves.
    let seed = 19;
    function random() {
        seed = seed * 16807 % 2147483647;
        return seed / 2147483647;
    }
    // The path widens towards the viewer and dissolves into the foreground.
    const door = 2105;
    const base = hill(door, 3) + 12;
    if (cabin) {
        const soil = ctx.createLinearGradient(0, base, 0, base + 162);
        soil.addColorStop(0, '#86704d');
        soil.addColorStop(.26, '#514c3d');
        soil.addColorStop(1, '#34382f00');
        ctx.fillStyle = soil;
        ctx.beginPath();
        ctx.moveTo(door - 7, base);
        ctx.bezierCurveTo(door - 18, base + 34, door - 154, base + 35, door - 138, base + 168);
        ctx.lineTo(door - 67, base + 168);
        ctx.bezierCurveTo(door - 111, base + 44, door + 4, base + 48, door + 7, base);
        ctx.fill();
    }
    // Seeded clumps of bent grass and silver seed heads.
    for (let i = 0; i < 11000; i++) {
        const x = random() * image.width;
        const z = random();
        const y = hill(x, 3) + z * 215;
        const h = (3 + z * 17) * random();
        ctx.strokeStyle = i % 4 ? '#06151b' : '#a6b07d';
        ctx.globalAlpha = .36 * (1 - z);
        ctx.beginPath();
        for (const lean of [-.3, .22, .7]) {
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x, y - h * .48, x + h * lean, y - h * (1 - Math.abs(lean) * .4));
        }
        ctx.stroke();
        if (i % 17 === 0) {
            ctx.fillStyle = '#f3d49a';
            ctx.beginPath();
            ctx.ellipse(x + h * .22, y - h, .75, 2.5, .35, 0, tau);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
    if (cabin)
        drawCabin(ctx, door + 34, base);
    return image;
}
function drawCabin(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.4, 1.4);
    function shape(color, ...points) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2)
            ctx.lineTo(points[i], points[i + 1]);
        ctx.fill();
    }
    function beam(color, width, x, y, u, v) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(u, v);
        ctx.stroke();
    }
    function oval(color, x, y, w, h) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    function pool(x, y, r, color) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, r);
        light.addColorStop(0, color);
        light.addColorStop(1, 'transparent');
        ctx.fillStyle = light;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.save();
    ctx.scale(1, .16);
    pool(0, 0, 88, '#040d12');
    pool(-24, 21, 31, '#ffaa4199');
    ctx.restore();
    // Small fieldstone foundation and hand-notched logs.
    shape('#191b1b', -49, -4, 45, -9, 45, -5, 3, 3, -49, 1);
    for (let i = 0; i < 12; i++)
        oval(i % 3 ? '#49443c' : '#666055', -48 + i * 4.5, -1, 2.5, 1.8);
    shape('#3c2921', -49, -2, -49, -39, -23, -65, 3, -39, 3, -2);
    shape('#221e1c', 3, -2, 3, -39, 46, -42, 46, -6);
    for (let i = 0; i < 10; i++) {
        const t = -4 - i * 3.85;
        beam('#1c1515', 3.9, -51, t, 4, t);
        beam(i % 3 ? '#704934' : '#82543a', 2.8, -51, t - .4, 4, t - .4);
        beam('#a07451', .55, -49, t - 1.4, 1, t - 1.4);
        beam('#090f16', 3.9, 4, t, 48, t - 4);
        beam(i % 3 ? '#44342c' : '#50382d', 2.6, 4, t - .4, 48, t - 4.4);
        for (const edge of [-51, 3, 47]) {
            const u = edge + (i % 2 ? .8 : 0), v = t - (edge === 47 ? 4 : 0);
            oval('#211918', u, v, 2.2, 2);
            oval(edge === 47 ? '#715441' : '#b28150', u, v - .3, 1.6, 1.45);
            oval('#63402d', u, v, .7, .7);
        }
    }
    for (let i = 0; i < 11; i++) {
        const u = -43 + 4 * i;
        beam('#936241', 1, u, -39, u, -60 + Math.abs(u + 23));
    }
    // Narrow stovepipe, overlapping boards and a lighter patch of new shingles.
    beam('#171e24', 5, 14, -56, 14, -81);
    beam('#73818a', 1, 12, -66, 12, -81);
    beam('#192128', 9, 9.5, -81, 18.5, -81);
    shape('#171b20', -60, -35, -23, -69, 25, -71, 60, -40, 10, -34, -23, -60, -55, -32);
    for (let row = 0; row < 6; row++) {
        for (let j = 0; j < 8; j++) {
            const u = -23 + row * 5.4 + j * 6.05, v = -68 + row * 5 - j * .4;
            const shade = row === 3 && (j === 2 || j === 3) ? '#73808a' : ['#435568', '#394b5a', '#4b5963', '#344553'][(row * 7 + j * j + j * row) % 4];
            shape(shade, u, v, u + 6, v - .4, u + 11.6, v + 4.6, u + 5.7, v + 5.1);
            beam('#a3b0b777', .6, u + 5.7, v + 4.7, u + 11.4, v + 4.3);
        }
    }
    beam('#a6ada8', 1.4, -24, -69, 26, -72);
    beam('#805740', 3, -57, -36, -23, -67);
    beam('#b18359', 2, -23, -67, 10, -36);
    beam('#28201e', 3, -49, -40, 2, -40);
    // Braced plank door and two uneven steps.
    ctx.fillStyle = '#211914';
    ctx.fillRect(-33, -33, 17, 32);
    for (let i = 0; i < 4; i++)
        beam(i % 2 ? '#674129' : '#89583a', 3.3, -30 + i * 3.6, -31, -30 + i * 3.6, -3);
    for (const t of [-28, -7])
        beam('#392a20', 2, -32, t, -17, t);
    beam('#392a20', 2, -31, -7, -18, -28);
    oval('#e2b258', -19, -16, 1, 1);
    for (let i = 0; i < 2; i++)
        beam('#ac8359', 2, -35 - i * 2, i * 3 - 1, -14 + i * 2, i * 3 - 1);
    // One warm window and a lamp by the door.
    pool(-12, -23, 18, '#ff943583');
    beam('#171719', 4, -12, -27, -12, -20);
    beam('#ffe990', 2.4, -12, -26, -12, -22);
    pool(23, -24, 23, '#ff922578');
    ctx.fillStyle = '#211714';
    ctx.fillRect(12, -34, 22, 21);
    for (const u of [14, 23.5])
        for (const t of [-32, -23]) {
            ctx.fillStyle = t === -32 ? '#ffedac' : '#ffad4f';
            ctx.fillRect(u, t, 8, 8);
        }
    beam('#be8956', 1.6, 10, -13, 36, -13);
    // Hand-stacked split firewood beneath a short lean-to.
    for (let row = 0; row < 4; row++)
        for (let i = 0; i < 6 - row; i++) {
            const u = 48 + i * 4.5 + row * 2, v = -5 - row * 4;
            oval('#241d19', u, v, 2.6, 2.6);
            oval((i + row) % 2 ? '#926640' : '#b18652', u, v, 2, 1.8);
            oval('#60412b', u, v, .85, .65);
        }
    beam('#242019', 2, 70, -19, 70, -3);
    beam('#151f26', 4, 45, -23, 74, -18);
    beam('#70808a', 1, 45, -25, 74, -20);
    // A single low stool beside the doorstep.
    for (const u of [-49, -40])
        beam('#4b3022', 2, u, -8, u + (u === -49 ? -2 : 2), 3);
    oval('#43291b', -45, -8, 8, 2.5);
    oval('#b38655', -45, -9, 8, 1.5);
    ctx.restore();
}
export async function loadTerrain(name) {
    // Full turn starting at north. Both textures place the horizon at 25%.
    const image = name === 'yangtze' ? new Image() : prairie(name === 'cabin');
    if (image instanceof HTMLImageElement) {
        image.src = 'terrain/yangtze.webp';
        await image.decode();
    }
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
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
            float y=.25-altitude*${(image.width / image.height).toFixed(1)}/6.28318531;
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
    // The horizon stays fixed as time advances. Keep its projection until
    // the camera, resolution or daylight actually changes.
    let cached;
    return (ctx, view, fov, w, h, equidistant, day) => {
        if (canvas.width !== ctx.canvas.width || canvas.height !== ctx.canvas.height) {
            canvas.width = ctx.canvas.width;
            canvas.height = ctx.canvas.height;
            gl.viewport(0, 0, canvas.width, canvas.height);
        }
        else if (cached && cached.az === view.az && cached.alt === view.alt && cached.fov === fov && cached.equidistant === equidistant && cached.day === day) {
            ctx.drawImage(canvas, 0, 0, w, h);
            return;
        }
        cached = { az: view.az, alt: view.alt, fov, equidistant, day };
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
