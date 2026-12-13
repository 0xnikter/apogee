"""Original procedural engine loops, contact transients and flight deck cues."""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
dest = Path(__file__).resolve().parents[1]/"SourceMedia"
rng = np.random.default_rng(59)
sr=44100
def time(n):
    return np.arange(int(sr*n))/sr
def noise(t,f,band="low"):
    y=signal.sosfilt(signal.butter(3,f,btype=band,fs=sr,output="sos"),rng.standard_normal(len(t)))
    return y/(np.std(y)+.0001)
def wave(t,f):
    return np.sin(2*np.pi*t*f)
def fx(name,s,loop=False):
    if loop:
        L=sr//3
        t=np.linspace(0,1,L)
        s[:L]=s[:L]*t+s[-L:]*(1-t)
        s=s[:-L]
    else:
        s[:100]*=np.linspace(0,1,100)
        s[-950:]*=np.linspace(1,0,950)
    s=np.tanh(s/np.percentile(np.abs(s),99.5)*.8)
    write(dest/(name+".wav"),sr,np.int16(s*28600))
t=time(5)
fx("Thruster",.5*noise(t,240)+.13*noise(t,2500)+.7*wave(t,51)+.38*wave(t,99+.04*np.sin(5*t))+.09*wave(t,455),True)
fx("Cabin",noise(t,310)*.6+.1*noise(t,7000)+wave(t,82)*.36+wave(t,127)*.24,True)
fx("Descent",noise(t,145)*.65+noise(t,1850)*.16+wave(t,39)*.3+wave(t,55)*.34,True)
for name,energy in (("Hull",1),("Breakup",2.4)):
    t=time(energy*1.85)
    s=(noise(t,480)*.8+wave(t,60-11*t))*np.exp(-5*t/energy)
    for k in range(20):
        d=t-rng.exponential(.105)*energy
        s+=(d>=0)*np.exp(-np.maximum(d,0)*(7+rng.random()*24))*(
             wave(d,rng.uniform(140,920))*.34+noise(t,3400)*.42)
    fx(name,s+.14*noise(t,100)*np.exp(-t))
t=time(.7)
fx("Pulse",(wave(t,150+1250*np.exp(-22*t))+.6*wave(t,91)+noise(t,2400)*.45)*np.exp(-10*t))
t=time(1.7)
fx("Fold",noise(t,1150)*np.exp(-15*(t-.63)**2)+wave(t,310-120*t)*np.exp(-18*(t-.62)**2)+1.4*wave(t,42)*np.exp(-4*(t-1)**2))
t=time(1.1)
fx("Beacon",wave(t,659)*np.exp(-6*t)+.85*wave(t,988)*np.exp(-7*np.abs(t-.19))+.48*wave(t,1318)*np.exp(-6*np.abs(t-.31)))
t=time(.11)
fx("Switch",wave(t,733)*np.exp(-56*t)+noise(t,7100)*np.exp(-120*t))
