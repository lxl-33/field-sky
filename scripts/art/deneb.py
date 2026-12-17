"""Run PYTHONNOUSERSITE=1 python3 scripts/art/deneb.py (NumPy, Pycairo, OpenCV, FFmpeg)."""
import json
from pathlib import Path
from math import sin, cos, pi
import numpy as np
import cairo
import cv2

out = Path('artwork/deneb')
out.mkdir(parents=True, exist_ok=True)
catalog = json.loads(Path('web/assets/catalog.json').read_text())
stars = {int(h[4:]): (r,d) for h,r,d,*_ in catalog['stars']}
start, count = catalog['groups']['Cyg']
links = catalog['lines'][start:start+count]
hips = [94779,95853,97165,100453,102098,102488,104732,107310,98110,95947]
assert set(hips) == {h for pair in links for h in pair}
r,d = np.radians([stars[h] for h in hips]).T
v = np.array([np.cos(r)*np.cos(d),np.sin(r)*np.cos(d),np.sin(d)]).T
z = v.mean(0)
z /= np.linalg.norm(z)
x = np.cross(z,[0,0,1])
x /= np.linalg.norm(x)
p = v @ np.array([x,np.cross(z,x)]).T / (v@z)[:,None]
p = (p-(p.max(0)+p.min(0))/2)*400/np.ptp(p,0).max()+300
assert len(np.unique(p,axis=0)) == len(hips)
wings = [
    (p[[3,2,1,0]], [(310,273),(305,212),(313,156),(339,108),(388,69),(444,41),(502,30),(554,41),(569,72),(535,112)]),
    (p[[3,5,6,7]], [(298,291),(239,287),(178,294),(124,314),(75,348),(35,391),(14,440),(18,485),(45,510),(90,486)])]
axis = [(271,209),p[4],(326,281),p[3],(382,352),p[8],(445,415),(463,448),(481,466),p[9],(511,478),(540,498)]
widths = [1,17,29,36,27,14,10,8,8,13,7,.2]

def curve(points,t):
    return np.array([np.interp(t,np.linspace(0,1,len(points)),c) for c in np.array(points).T])

faces = []
def face(a,b,c,light,tint,alpha=.54):
    faces.append(([a,b,c],light,tint,alpha))

def plume(o,e,w,bend,height,light,tint):
    delta = e-o
    n = np.array([-delta[1],delta[0]])/np.linalg.norm(delta)
    def at(t,k,ridge=0):
        return np.r_[o+t*delta+n*(k*w+bend*sin(pi*t)),height+ridge+sin(pi*t)*7-9*t]
    start = at(0,0)
    end = at(1,0)
    mid = at(.42,0,w*.56)
    for side,f in [(-1,1),(1,.58)]:
        a,b,c = at(.24,side*.84),at(.54,side),at(.81,side*.49)
        for u,v,l in [(start,a,.46),(a,b,.74),(b,c,.96),(c,end,1.22)]:
            face(u,v,mid,light*l*f,tint)
        face(b,c,at(.55,side*.92,1),light*1.4,tint,.8)

for side,(root,tips) in zip([1,-1],wings):
    for layer,(number,length,width) in enumerate([(21,.89,18),(16,1,16),(15,.70,15),(13,.43,13),(11,.24,10)]):
        for i in range(number):
            t = i/(number-1)
            o = curve(root,t*.94)
            e = curve(tips,t)
            plume(o,o+(e-o)*length*(1+.055*sin(i*4+layer)),width*(1-.42*t),
                  side*length*(11+6*t),(layer-1)*10+7*t,(.49 if layer==0 else .83)+.17*cos(i*2+layer-1),.5+.46*cos(t*6+layer*.74-.74))
    for i in range(11):
        plume(curve(root,i/11),curve(root,(i+1)/11),7,side*2,34,1,.3)

for i in range(-4,5):
    plume(p[3],np.array([255+i*10+abs(i)*5,196-i*7+abs(i)*7]),12,i*2,28-abs(i),1,.6)

# A continuous faceted volume from the tail through the breast to the bill.
rings = []
for i,(o,w) in enumerate(zip(axis,widths)):
    tangent = np.subtract(axis[min(len(axis)-1,i+1)],axis[max(0,i-1)])
    n = np.array([-tangent[1],tangent[0]])/np.linalg.norm(tangent)
    rings.append([np.r_[o+n*w*cos(a),36+w*.86*sin(a)] for a in np.arange(10)*pi/5])
for i,(a,b) in enumerate(zip(rings,rings[1:])):
    for j in range(10):
        k = (j+1)%10
        l = .64-.34*cos(j*pi/5)
        hue = .28 if i<10 else 1.9
        face(a[j],b[j],a[k],l,hue,.74)
        face(b[j],b[k],a[k],l*1.17,hue,.78)
for i in range(-2,3):
    plume(np.array([385,353]),np.array([298+12*i,243-8*i]),12,4*i,62-abs(i)*4,.94,.32)
face([495,462,55],[501,463,55],[497,466,55],.01,0,1)
verts = np.array([f[0] for f in faces])
light,hue,alpha = np.array([f[1:] for f in faces]).T
colors = np.array([[34,72,168],[70,218,243],[149,118,254],[255,191,117]])
palette = np.array([np.interp(hue,[0,.35,1,1.9],c) for c in colors.T]).T

def pose(points,t):
    x,y,z = (points-[347,317,36]).T
    # Rotate about the spine, with delayed flexion at the primary feathers.
    u,v = (x-y)*.70710678,(x+y)*.70710678
    a = .23*sin(t)+.32*np.tanh(u/50)*np.sin(t-.005*np.abs(u))
    u,z = u*np.cos(a)-z*np.sin(a),u*np.sin(a)+z*np.cos(a)
    b = .13*cos(t)
    v,z = v*cos(b)-z*sin(b),v*sin(b)+z*cos(b)
    return np.stack([(v+u)*.70710678+347,(v-u)*.70710678+317,z],axis=-1)

def sky(size):
    rng = np.random.default_rng(98)
    y,x = np.mgrid[:size,:size]/size
    fog = np.exp(-((x+y*.89-.88)*4)**2)
    field = np.zeros_like(x)
    for m in [5,10,20,45,90,180]:
        field += cv2.resize(rng.normal(size=(m,m)),(size,size),interpolation=cv2.INTER_CUBIC)/m**.32
    img = [5,8,23]+(fog*np.exp(field*.63))[:,:,None]*[6,13,27]
    img += np.exp(-((x-.22)**2+(y-.66)**2)*10)[:,:,None]*[15,2,19]
    img = img.clip(0,255).astype('uint8')
    for _ in range(4100):
        i,j = rng.integers(size,size=2)
        m = rng.random()**6
        cv2.circle(img,(int(i),int(j)),int(m*size/690),(18+149*m,32+151*m,54+158*m),-1,cv2.LINE_AA)
    return img

def render(t,background):
    size = len(background)
    buf = np.zeros((size,size,4),np.uint8)
    buf[:,:,:3] = background[:,:,::-1]
    buf[:,:,3] = 255
    surface = cairo.ImageSurface.create_for_data(buf,cairo.FORMAT_ARGB32,size,size)
    ctx = cairo.Context(surface)
    ctx.scale(size/630,size/630)
    ctx.translate(18,32)
    tri = pose(verts.reshape(-1,3),t).reshape(verts.shape)
    centers = tri.mean(1)
    normals = np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    normals /= np.linalg.norm(normals,axis=1)[:,None]
    gleam = np.abs(normals@np.array([.48*cos(t),.48*sin(t),.877]))**24
    flash = (.5+.5*np.cos(t*2-centers[:,0]/85+centers[:,1]/120))**14
    rgb = palette*light[:,None]*.94+(gleam*.52+flash*.29)[:,None]*[229,242,255]
    rgb = np.clip(rgb/255,0,1)
    for i in np.argsort(centers[:,2]):
        a,b,c = tri[i,:,:2]
        ctx.move_to(*a)
        ctx.line_to(*b)
        ctx.line_to(*c)
        ctx.close_path()
        ctx.set_source_rgba(*rgb[i],alpha[i])
        ctx.fill_preserve()
        ctx.set_line_width(.32)
        ctx.set_source_rgba(.69,.91,1,.12+.37*gleam[i])
        ctx.stroke()
    points = pose(np.c_[p,np.full(len(p),36)],t)[:,:2]
    ctx.set_line_width(.6)
    ctx.set_source_rgba(.85,.94,1,.62)
    for h,g in links:
        ctx.move_to(*points[hips.index(h)])
        ctx.line_to(*points[hips.index(g)])
        ctx.stroke()
    ctx.set_operator(cairo.OPERATOR_ADD)
    for i,(x,y) in enumerate(points):
        r = (3.5 if i==4 else 2.5 if i == 3 else 1.55)
        glow = cairo.RadialGradient(x,y,0,x,y,r*10)
        for k,a in [(0,1),(.1,.85),(.25,.28),(1,0)]:
            glow.add_color_stop_rgba(k,.52,.82,1,a)
        ctx.set_source(glow)
        ctx.paint()
        ctx.set_source_rgb(1,.97,.83)
        ctx.arc(x,y,r,0,2*pi)
        ctx.fill()
        for a in np.arange(4)*pi/2+.15:
            ctx.move_to(x-r*.19*sin(a),y+r*.19*cos(a))
            ctx.line_to(x+r*6*cos(a),y+r*6*sin(a))
            ctx.line_to(x+r*.19*sin(a),y-r*.19*cos(a))
            ctx.fill()
    surface.flush()
    img = buf[:,:,:3].copy()
    bloom = cv2.GaussianBlur(cv2.subtract(img,(104,104,104,0)),(0,0),size/170)
    return cv2.addWeighted(img,1,bloom,.53,0)

if __name__ == '__main__':
    bg = sky(1440)
    cv2.imwrite(str(out/'Deneb.png'),render(0,bg))
    import subprocess
    cv2.setNumThreads(2)
    with subprocess.Popen([
        'ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24',
        '-s','1080x1080','-r','24','-i','-','-c:v','libx264','-threads','4',
        '-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'Deneb.mp4')
    ],stdin=subprocess.PIPE) as encoder:
        for frame in range(144):
            img = render(2*pi*frame/144,bg)
            encoder.stdin.write(cv2.resize(img,(1080,1080),interpolation=cv2.INTER_AREA).tobytes())
    if encoder.returncode:
        raise RuntimeError('Video encoding failed')


def export_model():
    """Bake the wing cycle as eight glTF morph targets with vertex alpha."""
    import struct
    binary = bytearray()
    views, accessors = [], []
    def add(data,kind):
        a = np.asarray(data,dtype='<f4')
        views.append(dict(buffer=0,byteOffset=len(binary),byteLength=a.nbytes))
        binary.extend(a.tobytes())
        accessors.append(dict(bufferView=len(views)-1,componentType=5126,
                              count=len(a),type=kind,min=a.min(0).tolist(),max=a.max(0).tolist()))
        return len(accessors)-1

    def model(t):
        return (pose(verts.reshape(-1,3),t)-[300,300,0])*[.01,-.01,.01]
    base = model(0)
    colors = np.c_[np.clip(palette*light[:,None]/255,0,1)**1.8,alpha]
    attributes = dict(POSITION=add(base,'VEC3'),COLOR_0=add(colors.repeat(3,0),'VEC4'))
    n = 8
    targets = [dict(POSITION=add(model(2*pi*i/n)-base,'VEC3')) for i in range(1,n+1)]
    times = add(np.linspace(0,6,n+1)[:,None],'SCALAR')
    weights = add(np.eye(n)[np.arange(-1,n)].reshape(-1,1),'SCALAR')
    primitive = dict(attributes=attributes,targets=targets,material=0)
    material = dict(name='Moon glass',doubleSided=True,alphaMode='BLEND',
                    pbrMetallicRoughness=dict(metallicFactor=.12,roughnessFactor=.29))
    animation = dict(name='Flight',samplers=[dict(input=times,output=weights)],
                     channels=[dict(sampler=0,target=dict(node=0,path='weights'))])
    doc = dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],
               nodes=[dict(mesh=0,name='Cygnus')],meshes=[dict(primitives=[primitive])],
               materials=[material],animations=[animation],accessors=accessors,
               bufferViews=views,buffers=[dict(byteLength=len(binary))])
    header = json.dumps(doc).encode()
    header += b' '*(-len(header)%4)
    with (out/'Deneb.glb').open('wb') as f:
        f.write(struct.pack('<4s4I',b'glTF',2,28+len(header)+len(binary),len(header),0x4e4f534a))
        f.write(header)
        f.write(struct.pack('<I4s',len(binary),b'BIN\0'))
        f.write(binary)


if __name__ == '__main__':
    export_model()
