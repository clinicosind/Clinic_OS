# Original score + effects, 100 bpm (beat .6 s, bar 2.4 s)
import numpy as np, json
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000;D=86.4;N=int(SR*(D+3));rng=np.random.default_rng(4)
m=np.zeros((N,2));fx=np.zeros((N,2));send=np.zeros((N,2));rs=np.zeros((N,2));kicks=[]
def add(b,t,x,g=1,pan=0,s=0):
    i=int(t*SR);x=x[:max(0,N-i)];st=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*g*1.3;b[i:i+len(x)]+=st
    if s:send[i:i+len(x)]+=st*s
T=lambda d:np.arange(int(d*SR))/SR
f=lambda n:440*2**((n-69)/12)
def lp(x,c,o=2):return sosfilt(butter(o,c,'low',fs=SR,output='sos'),x)
def hp(x,c,o=2):return sosfilt(butter(o,c,'high',fs=SR,output='sos'),x)
def bp(x,a,b):return sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x)
def pluck(n,d=1.6,br=1):   # soft santoor-like string
    t=T(d);w=f(n);x=sum(np.sin(2*np.pi*w*k*(1+.0004*k*k)*t)*np.exp(-t*(2.4+1.5*k))/k**1.25*br**(k-1) for k in range(1,9));x*=np.minimum(t/.002,1);return x+.05*hp(rng.normal(size=len(t)),3000)*np.exp(-t*120)
def pad(n,d,c=1400):
    t=T(d);x=np.zeros(len(t))
    for det in(-.07,0,.08):
        w=f(n+det);x+=sum(np.sin(2*np.pi*w*k*t+rng.uniform(0,6))/k for k in range(1,9))
    a=np.minimum(t/.5,1)*np.minimum((d-t)/.6,1);return lp(x,c)*a/3
def bass(n,d):
    t=T(d);w=f(n);return (np.sin(2*np.pi*w*t)+.5*np.sin(4*np.pi*w*t)+.22*np.sin(6*np.pi*w*t))*.42*np.minimum(t/.008,1)*np.minimum((d-t)/.05,1)*np.exp(-t*.9)
def kick():t=T(.35);return np.sin(2*np.pi*(48*t+ 95*(1-np.exp(-t*32))/32))*np.exp(-t*11)
def clap():t=T(.25);return bp(rng.normal(size=len(t)),900,4200)*(np.exp(-t*26)+.6*np.exp(-np.abs(t-.012)*300))*.8
def shk(d=.06):t=T(d);return hp(rng.normal(size=len(t)),7000)*np.exp(-t*60)
def tabla(p=1):t=T(.3);return np.sin(2*np.pi*(185*p*t+ 30*(1-np.exp(-t*30))/30))*np.exp(-t*16)+.35*np.sin(2*np.pi*410*p*t)*np.exp(-t*30)
# chords: D lydian-ish warmth. (bass, notes)
C={'Bm':(35,[59,62,66,69]),'G':(31,[55,59,62,66]),'D':(38,[57,62,66,69]),'A':(33,[57,61,64,69]),'Em':(40,[55,59,64,66]),'F#m':(30,[57,61,66,69])}
bars=['Bm','Bm','G','Em',  'Bm','G',  'Em','G','Bm','A',  'D','D', 'D','A','Bm','G', 'D','A','G', 'Bm','G','A', 'D','F#m','G', 'Em','G','A', 'D','G', 'Em','A','G','G', 'D','D'] 
B=2.4
for i,c in enumerate(bars):
    t=i*B;b,ns=C[c]
    night=i<4;slips=4<=i<6;calc=6<=i<10;logo=10<=i<12;main=12<=i<30;end=30<=i<33;home=i==32 or i==31;fin=i>=33
    if not logo or i==11:
        for n in ns:add(m,t,hp(pad(n,B+.6,700 if night else 1000 if calc else 1700),160),.030 if night else .034,rng.uniform(-.6,.6),.5)
    if night:
        for k,n in enumerate([ns[0]+12,ns[2]+12]):add(m,t+k*1.2,pluck(n,2.4,.7),.11,(-.3,.3)[k],.9)
        add(m,t,bass(b+12,2.2),.12)
    if slips:
        for k in range(4):add(m,t+k*.6,bass(b+12,.5),.24);add(m,t+k*.6,tabla(1),.26,0,.2)
        for k in range(16):add(m,t+k*.15,shk(),.05+.07*(i-4+k/16),(-1)**k*.4)
    if calc:
        for k in range(8):add(m,t+k*.3,pluck(ns[[0,2,1,3,2,3,1,2][k]]+12,1,.8),.085,(-1)**k*.35,.5)
        for k in (0,2):add(m,t+k*.6,bass(b+12,1.1),.22)
        if i>=7:
            for k in range(8):add(m,t+k*.3,shk(),.06,(-1)**k*.3)
        if i>=8:
            for k in(0,1.5,2,3):add(m,t+k*.6,tabla(1 if k in(0,2) else 1.35),.2,.1,.3)
    if main or end or i==11:
        q=[0,2,3,1,2,3,1,2,0,3,2,1,3,2,1,2]
        for k in range(16):
            if i==11 and k<8:continue
            if (i>=30 and i>=32):continue
            add(m,t+k*.15,pluck(ns[q[(k+i*3)%16]]+12+(12 if k%8==3 else 0),.9,.75),.075*(1.25 if k%4==0 else .8),.5*np.sin(k*1.3),.45)
        if i!=11:
            for k in(0,.75,1.5,2.5,3) if main else(0,2):add(m,t+k*.6,bass(b+12,.42 if main else 1.1),.27)
    if main and i<30:
        brk=i in(24,28)
        for k in range(4):
            if not brk:add(rs,t+k*.6,kick(),.42);kicks.append(t+k*.6)
            if k%2:add(m,t+k*.6,clap(),.13,0,.35)
        for k in range(16):add(m,t+k*.15,shk(.05 if k%4!=2 else .1),.055 if k%4!=2 else .085,.35*(-1)**k)
        for k in(1.75,2.25,3.5):add(m,t+k*.6,tabla([1,1.35,1.12][int(k*4)%3]),.15,-.25,.3)
        if i%2:add(m,t+3.75*.6,tabla(1.5),.14,.3,.3)
    if i==30:
        for k in range(4):add(rs,t+k*.6,kick(),.36);kicks.append(t+k*.6)
# lead motif (original): appears with the logo, the main part and the end
mot=[(0,74),(.6,78),(.9,81),(1.5,79),(1.8,78),(2.4,76),(3.0,74),(3.6,69)]
for t0,g in((24.9,.13),(33.6,.09),(43.2,.09),(57.6,.1),(67.2,.1),(79.5,.14)):
    for dt,n in mot:add(m,t0+dt,pluck(n,2.2,.9),g,.12,.9);add(m,t0+dt,pluck(n+12,1.4,.6),g*.35,-.2,.9)
for n in(38,50,57,62,66,69,74):add(m,84.0,pluck(n,3.5,.8),.13,0,1)
# ---- effects
def wh(d,a,b,up=1):
    n=rng.normal(size=int(d*SR));t=np.linspace(0,1,len(n));o=np.zeros(len(n));M=24
    for k in range(M):
        c=a*(b/a)**(k/M);w=np.exp(-((t-(k+.5)/M)*M/1.3)**2);o+=bp(n,c*.7,min(c*1.4,20000))*w
    return o*np.sin(np.pi*t**(.7 if up else 1.4))**1.2
def click():t=T(.05);return (hp(rng.normal(size=len(t)),2500)*np.exp(-t*260)+np.sin(2*np.pi*1900*t)*np.exp(-t*160)*.5)
def paper():t=T(.22);x=bp(rng.normal(size=len(t)),900,6500);return x*(np.exp(-t*38)+.35*np.exp(-((t-.07)/.03)**2)*rng.uniform(.4,1))+.5*np.sin(2*np.pi*95*t)*np.exp(-t*38)
def ding(n=86):t=T(1.4);return sum(np.sin(2*np.pi*f(n)*r*t)*np.exp(-t*(4+3*k))/(k+1) for k,r in enumerate((1,2.76,5.4)))
def thud():t=T(.5);return np.sin(2*np.pi*(55*t+60*(1-np.exp(-t*30))/30))*np.exp(-t*8)
for i in range(6):add(fx,.6+i*1.2,click(),.05 if i%2 else .035,-.4,.3) # clock
for i in range(30):add(fx,5.2+i*.13,click(),.03,-.4,.2)
for i in range(16):add(fx,5.4+i*.24+.6,paper(),.07,.5,.2)
for i in range(12):
    a=9.6+(i*.6 if i<4 else 2.4+(i-4)*.3);add(fx,a+.06,paper(),.3,(-1)**i*.4,.25);add(fx,a+.06,thud(),.14)
add(fx,13.6,wh(.95,300,6000),.2);add(fx,14.45,thud(),.4,0,.5)
for i in range(5):
    for k in range(9):add(fx,14.4+1.75+i*.69+k*.085,click(),.045,.4,.1)
add(fx,20.0,thud(),.3,0,.6);add(fx,20.0,ding(74),.07,0,.8);add(fx,22.9,wh(1.15,200,9000),.28);add(fx,24.1,thud(),.55,0,.8);add(fx,24.12,ding(81),.09,0,1)
for i in range(4):add(fx,28.8+.6+i*.6+.35,paper(),.2,(-1)**i*.4,.2);add(fx,28.8+1.22+i*.6,click(),.13,.3)
def ok(t,n=86,g=.1):add(fx,t,click(),.35,.3);add(fx,t+.04,ding(n),g,.2,.6)
ok(36.0,81);ok(43.2,86,.12);add(fx,43.2,thud(),.2)
for k in range(14):add(fx,40.6+k*.05,click(),.05,.4)
for a in(28.8,45.6,52.8,60,67.2,72):add(fx,a-.05,wh(.6,400,5000),.13,.2,.2)
add(fx,38.4,wh(.6,300,8000),.18);add(fx,68.7,wh(.8,300,5000),.13,.3,.2)
t=T(.32);add(fx,47.55,np.sign(np.sin(2*np.pi*110*t))*np.exp(-t*9)*.4+0,.13,.3);add(fx,47.55,thud(),.3)
ok(49.6,83)
for k in range(12):add(fx,55.45+k*.115,bp(rng.normal(size=int(.1*SR)),2500,7000)*np.hanning(int(.1*SR)),.07,.4)
add(fx,57.6,click(),.5,.4,.3);add(fx,57.72,thud(),.35,.3,.3);add(fx,57.72,ding(69),.05,.3,.5)
for i in range(3):ok(60.95+i*.6,(74,78,81)[i],.07)
add(fx,63.2,ding(62),.1,.3,.5);add(fx,65.7,click(),.35,.4);add(fx,65.75,wh(.4,800,7000),.13,.5)
for i,n in enumerate((78,81,86)):ok(72.6+i*.6,n,.1)
add(fx,73.85,ding(90),.07,0,1);add(fx,78.3,click(),.7,.3,.3);add(fx,78.31,thud(),.25)
add(fx,79.5,thud(),.35,0,.8)
# ---- mix
# bands
ir=rng.normal(size=(int(2.2*SR),2))*np.exp(-np.arange(int(2.2*SR))/SR*2.9)[:,None];ir=np.stack([hp(lp(ir[:,c],5500),250) for c in(0,1)],1);ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([fftconvolve(send[:,c],ir[:,c])[:N] for c in(0,1)],1)
duck=np.ones(N)
for k in kicks:
    i=int(k*SR);n=int(.28*SR);duck[i:i+n]=np.minimum(duck[i:i+n],.55+.45*np.linspace(0,1,n)**.7)
env=np.interp(np.arange(N)/SR,[0,.8,13.9,14.4,14.5,23.4,24,24.1,78.2,78.4,79.2,79.4,84.6,86.3],[0,1,1.05,1.05,.9,1,.12,1,1,.25,.4,1,1,0])
mus=(m*duck[:,None]+rs+wet*.55)*env[:,None]
mus=mus[:int(D*SR)];fx=fx[:int(D*SR)]
np.save('mus.npy',mus);np.save('fx.npy',fx)
def fin(x,p,g):
    x=np.tanh(x*g);x*=.89/np.abs(x).max();wavfile.write(p,SR,(x*32767).astype(np.int16))
mix=mus+fx*.9;fin(mix,'music.wav',1.35/np.percentile(np.abs(mix),99.8)*.62)

F=np.abs(np.fft.rfft(mus[int(30*SR):int(60*SR)].mean(1)))**2;fr=np.fft.rfftfreq(int(30*SR),1/SR)
for a,b in((20,120),(120,300),(300,1000),(1000,3000),(3000,8000),(8000,16000)):print(a,b,round(10*np.log10(F[(fr>=a)&(fr<b)].sum()/F.sum()),1))
