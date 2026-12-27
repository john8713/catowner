# '집사가 될 고양!' 배경음악 악보 -> MIDI -> FluidR3 음원으로 연주. 사용: python3 tools/music.py <출력폴더>
import mido,random,subprocess,sys,os,re
out=sys.argv[1]; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'; TPB=480
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def pit(s): m=re.match(r'([A-G])([#b]?)(-?\d)',s); return N[m[1]]+{'#':1,'b':-1,'':0}[m[2]]+12*(int(m[3])+1)
Q={'':(0,4,7),'m':(0,3,7),'maj7':(0,4,7,11),'m7':(0,3,7,10),'7':(0,4,7,10),'m6':(0,3,7,9),'maj9':(0,4,7,11,14),'7sus':(0,5,7,10),'6':(0,4,7,9)}
def chord(c):
    c,_,b=c.partition('/'); m=re.match(r'([A-G][#b]?)(.*)',c); r=pit(m[1]+'3')%12; return r,[(r+i)%12 for i in Q[m[2]]],(pit(b+'3')%12 if b else r)
def voice(pcs,lo,hi=None,n=4):          # lo 위로 가장 가까운 자리바꿈
    v=[]; p=lo
    while len(v)<n: 
        if p%12 in pcs: v.append(p)
        p+=1
    return v
class Song:
    def __init__(s,bpm,seed): s.bpm=bpm; s.ev=[]; s.r=random.Random(seed); s.ch={}
    def inst(s,name,prog,vol,pan,rev=60,drum=False):
        c=9 if drum else [i for i in range(16) if i!=9 and i not in [v[0] for v in s.ch.values()]][0]; s.ch[name]=(c,prog,vol,pan,rev)
    def note(s,i,t,d,p,v,loose=.012):
        c=s.ch[i][0]; t=max(0,t+s.r.gauss(0,loose)); s.ev+= [(t,1,c,p,max(1,min(127,int(v+s.r.gauss(0,3.2))))),(t+d,0,c,p,0)]
    def mel(s,i,t,line,v,oct=0,leg=.96,swing=0,grace=0):
        t0=t
        for tok in line.replace('|',' ').split():
            n,_,d=tok.partition(':'); d=float(d or 1)
            if n!='r':
                off=swing if abs((t-t0)%1-.5)<.01 else 0; acc=5 if abs((t-t0)%1)<.01 else -3
                s.note(i,t+off,d*leg-off,pit(n)+12*oct,v+acc,.014)
            t+=d
        return t
    def save(s,name,tail,lufs=-21):
        m=mido.MidiFile(ticks_per_beat=TPB); tr=mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=int(6e7/s.bpm)))
        for c,p,vol,pan,rev in s.ch.values():
            for k,val in ((7,vol),(10,pan),(91,rev),(93,8)): tr.append(mido.Message('control_change',channel=c,control=k,value=val))
            tr.append(mido.Message('program_change',channel=c,program=p))
        last=0
        for t,on,c,p,v in sorted(s.ev,key=lambda e:(e[0],e[1])): k=int(t*TPB); tr.append(mido.Message('note_on' if on else 'note_off',channel=c,note=p,velocity=v,time=k-last)); last=k
        tr.append(mido.MetaMessage('end_of_track',time=int(tail*TPB))); mf=f'/home/claude/au/{name}.mid'; m.save(mf); w=mf[:-3]+'wav'
        subprocess.run(['fluidsynth','-ni','-q','-g','0.7','-r','44100','-o','synth.reverb.room-size=0.62','-o','synth.reverb.damp=0.35','-o','synth.reverb.level=0.75','-o','synth.reverb.width=0.8','-F',w,SF,mf],check=True,stderr=subprocess.DEVNULL)
        # 따뜻하게: 초고역을 눌러 카드 소리와 겹치지 않게
        dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',w])); f=f'highpass=f=45,treble=g=-4:f=5200,lowpass=f=12500,acompressor=threshold=-22dB:ratio=1.8:attack=30:release=300,loudnorm=I={lufs}:TP=-3:LRA=9,afade=t=out:st={dur-2.2}:d=2.2'
        return w,f
    def mp3(s,name,tail,**k): w,f=s.save(name,tail,**k); subprocess.run(['ffmpeg','-y','-v','error','-i',w,'-af',f,'-ar','44100','-c:a','libmp3lame','-b:a','112k','-metadata','title='+name,f'{out}/{name}.mp3'],check=True)

# ---- 1. 창가의 오후 (F장조 왈츠): 나일론 기타, 피아노, 클라리넷, 첼레스타
s=Song(94,1); s.inst('gtr',24,84,48); s.inst('pno',0,88,70,75); s.inst('cla',71,62,82,80); s.inst('cel',8,58,92,90); s.inst('bas',32,82,62,40); s.inst('str',48,34,64,100)
A='Fmaj7 Am7 Bbmaj7 C7 Fmaj7 Dm7 Gm7 C7 Fmaj7 Am7 Bbmaj7 Bbm6 F/A Dm7 Gm7 F'.split(); B='Bbmaj7 C7 Am7 Dm7 Gm7 C7 Fmaj7 F7 Bbmaj7 Bbm6 Am7 D7 Gm7 C7 Fmaj7 C7'.split()
mA='A4 C5 F5 | E5:2 C5 | D5 F5 D5 | C5:3 | A4 C5 F5 | A5:2 F5 | G5 F5 D5 | E5:3 | A4 C5 F5 | E5:2 C5 | D5 F5 A5 | G5:2 F5 | A5:1.5 G5:.5 F5 | D5:2 F5 | Bb4 D5 E5 | F5:3'
mB='D5 F5 A5 | G5:2 E5 | C5 E5 G5 | F5:3 | Bb4 D5 F5 | E5:2 D5 | C5:3 | r A4 C5 | D5:1.5 C5:.5 D5 | F5:2 G5 | E5:1.5 D5:.5 C5 | F#5:2 A5 | G5 F5 D5 | E5 D5 C5 | A4:3 | r:3'
def waltz(t,ch,v=52,bass=True,strs=False):
    for k,c in enumerate(ch):
        r,p,b=chord(c); vs=voice(p,52); s.note('bas',t,2.6,(b+36 if b>=4 else b+48)-0,58) if bass else None
        pat=(0,1,2,3,2,1) if k%2==0 else (0,2,1,3,1,2)
        for j,x in enumerate(pat): s.note('gtr',t+j*.5,1.3,vs[x],v-(0 if j==0 else 9)+(4 if j==2 else 0))
        if strs: [s.note('str',t,3.0,x,34,.03) for x in voice(p,57,n=3)]
        t+=3
    return t
t=waltz(0,['Fmaj7','Gm7','Fmaj7','C7'],bass=False)
s.mel('pno',t,mA,60); t=waltz(t,A)
s.mel('cla',t,mB,54,leg=1.0); t=waltz(t,B,strs=True)
s.mel('pno',t,mA,58); s.mel('cel',t,mA,36,oct=0); t=waltz(t,A,strs=True)
s.mel('cel',t,'A5 F5 C5 | D5:2 Bb4 | A4 C5 F5 | A5:3',44); t=waltz(t,['Fmaj7','Bbmaj7','Gm7','Fmaj7'],v=46)
for i,x in enumerate(voice(chord('Fmaj7')[1],53,n=5)): s.note('gtr',t+i*.09,4,x,44)
s.note('bas',t,4,41,50); s.mp3('bgm1',7)

# ---- 2. 방석 위 낮잠 (D장조, 느린 보사노바풍): 일렉트릭 피아노, 비브라폰, 기타, 브러시
s=Song(74,2); s.inst('ep',4,72,52,70); s.inst('vib',11,74,80,90); s.inst('gtr',24,70,44,60); s.inst('bas',32,84,64,35); s.inst('kit',40,58,70,50,drum=True); s.inst('flt',73,52,76,95)
A='Dmaj9 Bm7 Gmaj7 A7sus Dmaj9 F#m7 Gmaj7 A7'.split(); B='Gmaj7 F#m7 Em7 Dmaj7 Gmaj7 F#m7,B7 Em7 A7sus'.split()
mA='r F#5:.5 E5:.5 D5 A4 | B4:1.5 D5:.5 F#5:2 | r G5:.5 F#5:.5 D5 B4 | E5:3 r | r F#5:.5 E5:.5 D5 A5 | C#5:1.5 E5:.5 A4:2 | B4 D5 G5 F#5 | E5:3 r'
mB='r:.5 D5:.5 G5 F#5 D5 | C#5:1.5 E5:.5 A5:2 | r:.5 G5:.5 F#5 E5 B4 | F#5:3 r | r:.5 D5:.5 G5 B5 A5 | A5 F#5 D#5 F#5 | G5:1.5 F#5:.5 E5 D5 | E5:3 r'
def bossa(t,ch,drum=True,ep=44,g=40):
    for k,bar in enumerate(ch):
        cs=bar.split(','); L=4/len(cs)
        for q,c in enumerate(cs):
            r,p,b=chord(c); T=t+q*L; lo=b+36 if b>=4 else b+48; s.note('bas',T,1.4,lo,60); s.note('bas',T+1.5,.45,lo+7 if lo<45 else lo-5,46)
            if L==4: s.note('bas',T+2,1.3,lo+7 if lo<45 else lo-5,54); s.note('bas',T+3.5,.45,lo,44)
            vs=voice(p,54); up=voice(p,59,n=3)
            for x in vs: s.note('ep',T,L*.92,x,ep,.018)
            for o in ((.5,1.5,2.5,3) if L==4 else (.5,1.5)): [s.note('gtr',T+o+j*.012,.42,x,g-(6 if o==.5 else 0)) for j,x in enumerate(up)]
        if drum:
            for j in range(8): s.note('kit',t+j*.5,.2,42,(26 if j%2==0 else 19))
            for o in ((0,1.5,3) if k%2==0 else (1,2.5)): s.note('kit',t+o,.2,37,24)
            s.note('kit',t,.3,36,30); s.note('kit',t+2.5,.3,36,24)
        t+=4
    return t
t=bossa(0,['Dmaj9','Gmaj7'],drum=False,g=30); s.mel('vib',t,mA,56,leg=1.2); t=bossa(t,A); s.mel('flt',t,mB,50,leg=1.0); t=bossa(t,B); s.mel('vib',t,mA,56,leg=1.2); t=bossa(t,A)
s.mel('vib',t,mB,50,leg=1.2); s.mel('flt',t+16,'D5:4 | D#5:4 | B4:4 | C#5:3 r',36); t=bossa(t,B); s.mel('vib',t,'r F#5:.5 E5:.5 D5 A4 | B4:4',48,leg=1.3); t=bossa(t,['Dmaj9','Gmaj7'],drum=False)
for i,x in enumerate(voice(chord('Dmaj9')[1],50,n=6)): s.note('ep',t+i*.07,5,x,40)
s.note('bas',t,5,38,52); s.mp3('bgm2',7)

# ---- 3. 털실공 굴러간다 (G장조, 살짝 스윙): 피치카토, 마림바, 클라리넷
s=Song(98,3); s.inst('piz',45,78,46,75); s.inst('mar',12,74,84,70); s.inst('cla',71,60,72,85); s.inst('bas',32,84,62,35); s.inst('gtr',24,66,54,55); s.inst('kit',40,48,70,50,drum=True); s.inst('cel',8,52,94,95)
A1='G Em7 C6 D7 G B7 C6 D7'.split(); A2='G Em7 C6 D7 G,E7 Am7,D7 G G'.split()[:]; B='C6 Cm6 G/B E7 Am7 D7 G D7'.split()
m1='D5 B4:.5 D5:.5 G5 r | E5 D5:.5 B4:.5 D5:2 | E5 G5:.5 E5:.5 C5 E5 | D5:3 r | D5 B4:.5 D5:.5 G5 A5 | B5:1.5 A5:.5 F#5:2 | G5 E5:.5 C5:.5 E5 G5 | A5 F#5 D5:2'
m2='D5 B4:.5 D5:.5 G5 r | E5 D5:.5 B4:.5 D5:2 | E5 G5:.5 E5:.5 C5 E5 | D5:3 r | B5:1.5 A5:.5 G#5 E5 | C5:.5 E5:.5 A5 F#5 D5 | G5:3 r | r:4'
mB='E5:1.5 D5:.5 E5 G5 | Eb5:1.5 D5:.5 C5 A4 | B4 D5 G5:2 | G#5 B5 E5:2 | C5 E5 A5 G5 | F#5:1.5 E5:.5 D5 A4 | B4:3 r | r:4'
SW=.12
def stroll(t,ch,drum=True):
    for k,bar in enumerate(ch):
        cs=bar.split(','); L=4//len(cs)
        for q,c in enumerate(cs):
            r,p,b=chord(c); T=t+q*L; lo=b+36 if b>=4 else b+48
            for h in range(0,L,2): s.note('bas',T+h,.85,lo if h==0 else (lo+7 if lo<45 else lo-5),58); [s.note('gtr',T+h+1+j*.010,.35,x,38) for j,x in enumerate(voice(p,59,n=3))]; s.note('piz',T+h+1.5+SW,.3,voice(p,64,n=3)[(k+h)%3],40)
        if drum:
            for j in range(4): s.note('kit',t+j,.2,42,24 if j%2 else 17); s.note('kit',t+j+.5+SW,.2,42,13)
            s.note('kit',t+1,.2,37,20); s.note('kit',t+3,.2,37,23)
        t+=4
    return t
t=stroll(0,['G','D7'],False); s.mel('cla',t,m1,54,swing=SW,leg=.88); t=stroll(t,A1); s.mel('mar',t,m2,60,swing=SW); t=stroll(t,A2); s.mel('cla',t,mB,52,swing=SW,leg=.97); t=stroll(t,B)
s.mel('mar',t,m2,56,swing=SW); s.mel('cel',t,m2,32,swing=SW,oct=0); s.mel('piz',t+28,'D5:.5 B4:.5 G4 r:2',46,swing=SW); t=stroll(t,A2); s.mel('mar',t,'D5 B4:.5 D5:.5 G5 r | G4:.5 B4:.5 D5:.5 F#5:.5 G5:2',48,swing=SW); t=stroll(t,['C6','G'],False)
s.note('bas',t,3,43,52); [s.note('gtr',t+i*.06,3.5,x,42) for i,x in enumerate(voice(chord('G')[1],55,n=5))]; s.mp3('bgm3',6)

# ---- 짧은 신호음과 승리곡 (같은 악기로 연주해 음악과 어울리게)
def cue(name,bpm,f,tail=3):
    global s; s=Song(bpm,9); s.inst('cel',8,96,72,60); s.inst('mar',12,100,58,45); s.inst('gtr',24,92,54,45); s.inst('piz',45,96,60,45); s.inst('pno',0,84,64,50); s.inst('bas',32,90,62,30); s.inst('glk',9,70,80,70); f(); w,_=s.save(name,tail); return w
cue('turn',110,lambda:(s.mel('mar',0,'C5:.5 F5:1',72),s.mel('gtr',0,'A4:.5 C5:1',50)),2)
cue('bell',120,lambda:(s.mel('cel',0,'C6:.5 A5:.5 F6:2',74,leg=2),s.mel('glk',.02,'r:1 F6:2',34)),4)
cue('point',120,lambda:s.mel('cel',0,'A5:.25 C6:1',66,leg=2),2)
cue('merge',116,lambda:(s.mel('cel',0,'F5:.33 A5:.33 C6:.34 F6:2',68,leg=2),s.mel('gtr',0,'F4:.33 A4:.33 C5:.34 F5:2',60,leg=1.5),s.mel('piz',0,'F4:1 C5:1',58)),4)
cue('goal',112,lambda:(s.mel('mar',0,'C5:.5 F5:.5 A5:.5 C6:1.5',72),s.mel('cel',1.5,'C6:1.5',50),s.mel('gtr',0,'F4:.5 A4:.5 C5:.5 F5:1.5',58,leg=1.5),s.mel('bas',0,'F2:1.5 C3:1.5',64)),4)
cue('no',120,lambda:s.mel('mar',0,'E4:.3 C4:.7',64),2)
def win():
    s.mel('pno',0,'C5:.5 F5:.5 A5:1 G5:.5 A5:.5 | Bb5:.5 A5:.5 G5:.5 E5:.5 F5:2',72); s.mel('cel',0,'C5:.5 F5:.5 A5:1 G5:.5 A5:.5 | Bb5:.5 A5:.5 G5:.5 E5:.5 F5:2',44,oct=1)
    for b,c in ((0,'F'),(1.5,'Dm7'),(3,'Gm7'),(4,'C7'),(5,'F')):
        r,p,bb=chord(c); s.note('bas',b,.9,bb+36 if bb>=4 else bb+48,68); [s.note('gtr',b+.02*i,1.2 if b<5 else 3,x,56) for i,x in enumerate(voice(p,53))]
    s.mel('piz',0,'F4 A4 C5 Bb4 G4',54); s.mel('glk',5.3,'A5:.25 C6:.25 F6:2',44)
cue('win',132,win,5)
