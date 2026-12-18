"""极光的背面 · The Far Side of the Aurora

Render with python3 scripts/music/aurora.py [output.mp3] (NumPy and FFmpeg).
Two 16-bar verses in 3/4, crotchet = 60. Render each voice on a ring
so even the decay of the last chime is present in the first bar.
"""
from pathlib import Path
import numpy as np
import subprocess
import sys

rate = 44100
length = rate*96
rng = np.random.default_rng(408)
sin, tau = np.sin, np.pi*2
bed = np.zeros((2,length),dtype=np.float32)
keys = np.zeros_like(bed)
halo = np.zeros_like(bed)

def note(bus, when, y, pan):
    pos = round(when*rate)%length
    end = min(pos+len(y),length)
    for channel, gain in zip(bus, (np.sqrt(1-pan), np.sqrt(1+pan))):
        channel[pos:end] += y[:end-pos]*gain
        if end-pos < len(y): channel[:len(y)-end+pos] += y[end-pos:]*gain

def freq(midi):
    return 440*2**((midi-69)/12)

def times(seconds):
    return np.arange(round(seconds*rate))/rate

def taper(t,duration):
    return sin(np.minimum(1.,np.maximum(0,t/duration))*tau/4)**2

def swell(when, midi, gain, pan, bass=False):
    t = times(9 if bass else 11)
    f = freq(midi)
    attack = 1.6 if bass else rng.uniform(2.4,3.6)
    env = taper(t,attack)*taper(t[-1]-t,2.1 if bass else 4.2)
    for direction in (-1,1):
        phase = tau*f*(1+direction*(.00055 if bass else .00165))*t
        phase += rng.uniform(-np.pi,np.pi)+.17*sin(tau*t*rng.uniform(.13,.3))
        color = .55-.36*np.cos(tau*t/9+rng.uniform(-1,1))
        voice = sin(phase)+color*(.37*sin(phase*2)+.19*sin(phase*3)+.078*sin(phase*4))
        if not bass:
            voice += .10*color*sin(phase*5.001+.4*sin(t*2))
        note(bed,when-attack*.72,voice*env*gain*.5,pan+direction*(.04 if bass else .28))

def glass(when,midi,weight,pan,backwards=False):
    t = times(8)
    phi = tau*freq(midi)*t+.07*sin(2.3*t)
    # The high modes of a struck glass disappear before its fundamental.
    tone = sin(phi+.37*np.exp(-t*4.)*sin(phi*2.003))+.20*sin(phi*1.0018)
    tone += .25*sin(phi*2.006)*np.exp(-t*1.7)+.087*sin(phi*3.96)*np.exp(-t*3.6)
    tone += .062*sin(phi*5.43)*np.exp(-t*7.8)
    y = tone*weight*taper(t,.022 if not backwards else .24)*np.exp(-t*.74)*taper(8-t,2)
    if backwards: note(halo,when-7.8,y[::-1],pan)
    else: note(keys,when,y,pan)

# Bass, four interior voices, and the upper phrase. Each chord lasts two bars.
score = [
 (38,[57,61,64,66],[(.50,73),(1.88,69),(3,76)]),
 (37,[52,57,59,64],[(1,73),(2.50,71),(3.50,69)]),
 (35,[54,57,61,62],[(.05,66),(1.5,69),(2.04,73),(4.4,76)]),
 (33,[52,56,61,64],[(.50,73),(3.40,68)]),
 (38,[54,57,61,64],[(.48,73),(1.90,69),(3.02,76),(4.52,78)]),
 (40,[56,59,61,66],[(.90,76),(2.45,71),(3.10,68)]),
 (42,[52,57,61,68],[(.03,69),(2.01,68),(3.00,64)]),
 (40,[54,57,59,64],[(1.90,61),(4.50,64),(5.46,68)]),
 (38,[54,57,61,64],[(.04,69),(1.55,73),(2.92,76),(4.01,81)]),
 (45,[52,56,59,61],[(.51,80),(1.97,76),(3.52,73)]),
 (40,[56,59,61,66],[(.02,71),(1.51,73),(2.95,78),(4.53,80)]),
 (42,[57,61,64,68],[(.43,81),(1.9,76),(3.07,73),(4.70,69)]),
 (35,[54,57,61,62],[(.52,73),(1.97,69),(3.07,66)]),
 (37,[52,56,59,64],[(1.03,68),(2.51,71),(4.01,76)]),
 (38,[54,57,61,64],[(.48,73),(2.04,69),(3.07,64)]),
 (40,[52,57,59,66],[(.51,66),(2.95,71)]),
]
for i,(root,chord,phrase) in enumerate(score):
    start = 6*i
    swell(start,root,.55,0,True)
    for j,pitch in enumerate(chord):
        swell(start+rng.uniform(-.32,.32),pitch,[.24,.18,.16,.13][j],[-.22,.36,-.43,.13][j])
    for j,(at,pitch) in enumerate(phrase):
        glass(start+at,pitch,.48*(1-.05*j)*rng.uniform(.88,1.12)*min(1,2**((75-pitch)/18)),rng.uniform(-.35,.35))
    if i in (1,3,6,7,9,11,14,15):
        glass(start+6.4,score[(i+1)%16][2][0][1],.17,rng.choice([-.58,.58]),True)
    if 4<=i<14:
        for j,k in enumerate([0,2,1,3,2,1]):
            if i in (6,7,12,13) and j%2: continue
            glass(start+.016*rng.normal()+j,chord[k],.108 if j%2 else .138,(-1)**j*.56)

# Dotted echoes cross the stereo image. Convolution is circular as well.
for d,amp in [(.75,.225),(1.5,.13),(2.25,.089),(3,.06)]:
    halo += amp*np.roll(keys[::-1] if d%1.5 else keys,round(rate*d),axis=1)
mix = .74*bed+keys+halo
for channel in range(2):
    t = times(7)
    impulse = rng.normal(size=len(t))*np.exp(-t*1.05)*taper(t,.09)
    impulse = np.convolve(impulse,np.hanning(15),'same')
    impulse /= np.linalg.norm(impulse)
    dry = .19*bed[channel]+.48*(keys[channel]+halo[channel])+.17*keys[1-channel]
    wet = np.fft.irfft(np.fft.rfft(impulse,n=length)*np.fft.rfft(dry),n=length)
    mix[channel] += .27*wet.astype(np.float32)
mix = np.tanh(.72*mix)
output = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'web/assets/music/aurora.mp3'
subprocess.run([
    'ffmpeg','-v','error','-y','-f','s16le','-ar',str(rate),'-ac','2','-i','-',
    '-af','volume=-2.65dB','-metadata','title=极光的背面','-metadata','comment=寻星原创电子器乐，使用代码合成。',
    '-id3v2_version','3','-codec:a','libmp3lame','-b:a','160k',str(output),
], input=(mix.T*31500).astype('<i2').tobytes(), check=True)
