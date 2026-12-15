"""Partitura original y efectos sincronizados para el reel de Green Alliance."""
import wave
import numpy as np
from scipy import signal

SR=48000
TAU=2*np.pi

def track(path,seed,duration,cues):
    reveal,card,partners,phone,tap,end=cues
    rng=np.random.default_rng(seed)
    music,fx=[np.zeros((SR*duration,2)) for _ in range(2)]
    def times(seconds):
        return np.arange(round(SR*seconds))/SR
    def add(bus,t,wav,vol,pan=0):
        start=round(SR*t)
        n=min(len(wav),len(bus)-start)
        if n<=0: return
        bus[start:start+n]+=vol*wav[:n,None]*np.sqrt([1-pan,1+pan])
    def hz(note):
        return 440*2**((note-69)/12)
    def pluck(t,note,gain,pan=0,decay=.22,bus=music):
        u=times(decay*6)
        w=TAU*hz(note)*u
        tone=(np.sin(w+.56*np.sin(w*2.002)*np.exp(-u*20))+.24*np.sin(2.002*w)+.085*np.sin(3*w))
        tone*=np.exp(-u/decay)*(1-np.exp(-u*410))
        for dt,v,p in [(0,1,pan),(.1875,.16,-pan),(.375,.07,pan)]:
            add(bus,t+dt,tone,gain*v,p)
    def air(t,length,amp,band,pan=0,swell=False):
        u=times(length)
        hiss=signal.sosfilt(signal.butter(2,band,btype='bandpass',fs=SR,output='sos'),rng.normal(size=len(u)))
        envelope=np.sin(np.pi*(u/length)**1.8)**2 if swell else np.exp(-8*u/length)*(1-np.exp(-u*2300))
        add(fx,t,hiss*envelope,amp,pan)
    def kick(t,weight=1):
        u=times(.37)
        add(music,t,np.sin(TAU*(54*u+2.2*(1-np.exp(-46*u))))*(1-np.exp(-850*u))*np.exp(-u*17),.36*weight)
    # Re mayor, a 120 pulsos por minuto. El último acorde deja espacio al cierre.
    chords=[(38,[57,61,64,66]),(33,[56,59,61,64]),(35,[57,61,62,66]),
            (31,[54,57,59,62]),(38,[54,57,59,64,66])]
    for bar,(root,notes) in enumerate(chords):
        at=bar*2
        u=times(2.26)
        env=np.minimum(1,u/.115)*np.exp(-u*.68)*np.clip((2.26-u)/.42,0,1)
        for j,note in enumerate(notes):
            w=TAU*hz(note)*u
            add(music,at,env*(np.sin(w)+.54*np.sin(w*1.003)+.09*np.sin(2*w)),.047,(j%3-1)*.4)
        for off in ([0] if bar==4 else [0,.75,1.5]):
            pluck(at+off,root,.21 if off==0 else .125,0,.32 if off==0 else .18)
        kick(at)
        if bar<4:
            kick(at+1,.79)
            for j in range(1,8,2):
                air(at+.25*j,.116,.052,(6300,11500),(-1)**(j//2)*.26)
            for j in (.5,1.5):
                air(at+j,.17,.11,(1200,4300),.05)
                pluck(at+j,72,.026,0,.042)
    motif=[(0,69),(.375,73),(.75,76),(1.25,78),(1.5,76),(2.25,73),(2.625,71),(3,69),(3.5,64),
           (4,66),(4.375,69),(4.75,73),(5.25,78),(5.5,76),(6,74),(6.5,71),(6.875,69),(7.25,66),
           (8,69),(8.25,74),(8.5,78),(8.75,81)]
    for i,(beat,note) in enumerate(motif):
        pluck(beat,note,.14 if beat%1==0 else .108,(-1)**i*.21,.33 if beat>=8 else .23)
    # Aire en los movimientos grandes y un ataque tonal al asentarse cada objeto.
    for at,length,pitch in [(reveal,.67,85),(card,.56,78),(partners,.38,81),(phone+.25,.59,83),(tap,.28,90),(end,.43,86)]:
        air(at-length,length,.066,(350,2500),-.15,True)
        air(at,.115,.13,(630,3700),.09)
        pluck(at,pitch,.069,.13,.21,fx)
    for i,n in enumerate([74,78,81,85,86]):
        at=3.88+i*.091
        air(at,.09,.119,(400,2300),(-1)**i*.48)
        pluck(at,n,.066,(-1)**i*.35,.065,fx)
    u=times(duration)
    duck=1-.57*np.exp(-((u-7.84)/.104)**2)
    tail=np.clip((duration-u)/.53,0,1)
    result=(music*duck[:,None]+fx)*tail[:,None]
    result=np.tanh(result*1.6)*.90
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,SR,0,'NONE',''))
        out.writeframes((result*32767).astype('<i2').tobytes())
