import { rad } from './sky.js';
export async function loadTerrain(name) {
    // Both panoramas start at north, with the astronomical horizon at row 256.
    const image = new Image();
    image.src = 'terrain/' + name + '.webp';
    await image.decode();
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
            // The upper quarter spans 22.5° of skyline. The rest reaches straight down.
            float y=.25-altitude*(altitude>0.?4.:3.)/6.28318531;
            if(y<0.)discard;
            vec4 pixel=texture2D(terrain,vec2(x,y));
            // Cool the reflected light at night, leaving warm window light intact.
            vec3 ambient=mix(vec3(.29,.38,.51),vec3(1.),sqrt(light));
            ambient*=1.-.32*smoothstep(.30,1.08,-altitude);
            float glow=smoothstep(.18,.34,pixel.r-pixel.b);
            gl_FragColor=vec4(pixel.rgb*mix(ambient,vec3(1.),glow),pixel.a);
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
        gl.uniform1f(uniform('light'), day);
        gl.uniform1f(uniform('focal'), Math.min(canvas.width, canvas.height) / (equidistant ? fov * rad : 2 * Math.tan(fov * rad / 2)));
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ctx.drawImage(canvas, 0, 0, w, h);
    };
}
