# 효과음을 파일 하나(sfx.wav)로 묶고 위치표(sfx-map.js)를 만듦. 사용: python3 tools/sfx.py <game-sound-effects/public/sounds> <악기 신호음 wav 폴더> <public>
import subprocess,numpy as np,sys,json,wave
S,C,P=sys.argv[1:4]; SR=32000; rng=np.random.default_rng(4)
def rd(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).copy()
def trim(x,mx=None,lo=.02):
    a=np.abs(x); m=a.max(); i=np.where(a>m*lo)[0]; x=x[max(0,i[0]-96):i[-1]+400]; 
    if mx and len(x)>mx*SR: x=x[:int(mx*SR)]
    k=min(len(x)//3,int(.05*SR)); x=x.copy(); x[-k:]*=np.linspace(1,0,k)**1.5; return x
def lp(x,f): F=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(F/np.sqrt(1+(q/f)**6),len(x)).astype(np.float32)
def hits(f,n=1,ln=.13):                          # 여러 번 부딪히는 녹음에서 한 번씩 잘라 냄
    x=rd(f); e=np.convolve(np.abs(x),np.ones(64)/64,'same'); out=[]; e=e.copy()
    for _ in range(n): i=int(np.argmax(e)); s=max(0,i-160); out.append(trim(x[s:s+int(ln*SR)],lo=.0)); e[max(0,i-3200):i+3200]=0
    return out
c=lambda n:f'{S}/{n}.mp3'; many=lambda p,ids,**k:[trim(rd(c(p%i)),**k) for i in ids]
def purr():
    n=int(2.2*SR); t=np.arange(n)/SR; o=np.zeros(n+4000); f=25+2.2*np.sin(2*np.pi*.45*t); ph=0; last=0; cur=0
    for i in range(n):
        ph+=f[i]/SR
        if ph>=1:
            ph-=1; k=1400; b=rng.normal(size=k)*np.exp(-np.arange(k)/260); o[i:i+k]+=b*(1+.2*rng.normal())
    o=o[:n]; F=np.fft.rfft(o); q=np.fft.rfftfreq(n,1/SR); o=np.fft.irfft(F*np.exp(-(np.log(np.maximum(q,1)/210)/.85)**2),n); return (o*np.sin(np.pi*np.clip(t/2.2,0,1))**.6).astype(np.float32)
sh=rd(c('casino-audio/card-shuffle')); w=int(.92*SR)
B={ 'draw':(many('casino-audio/card-slide-%d',(1,2,3,4),mx=.32),.42),'slide':(many('casino-audio/card-shove-%d',(1,2,3,4),mx=.42),.34),'place':(many('casino-audio/card-place-%d',(1,2,3,4),mx=.26),.44),
 'thud':(many('rpg-audio/bookPlace%d',(1,2,3),mx=.28),.40),'riffle':([trim(sh[:w]),trim(sh[int(1.05*SR):int(1.05*SR)+w])],.40),'fan':(many('casino-audio/card-fan-%d',(1,)),.32),
 'dice':([lp(x,9000) for i in (1,2,3) for x in hits(c(f'casino-audio/dice-throw-{i}'),2)],.55),'shake':(many('casino-audio/dice-shake-%d',(1,2),mx=.55),.40),
 'knock':([lp(x,5200) for x in many('impact-sounds/impactWood_light_%03d',(0,1,2),mx=.2)],.36),'coin':(many('impact-sounds/impactMetal_light_%03d',(0,2),mx=.45),.30),'soft':(many('impact-sounds/impactSoft_medium_%03d',(0,1,2),mx=.25),.42),
 'tap':([lp(x,4200) for x in many('casino-audio/chip-lay-%d',(1,2),mx=.1)],.22),'page':(many('rpg-audio/bookFlip%d',(1,2,3),mx=.6),.40),'bookOpen':(many('rpg-audio/bookOpen%s',('',)),.38),'bookClose':(many('rpg-audio/bookClose%s',('',)),.38),
 'meow':([trim(rd(c('opengameart/cat-1')))],.26),'purr':([purr()],.42)}
for n,g in (('turn',.30),('bell',.34),('point',.26),('merge',.40),('goal',.42),('no',.26),('win',.48)): B[n]=([trim(rd(f'{C}/{n}.wav'),lo=.006)],g)
gap=np.zeros(int(.04*SR),np.float32); out=[gap]; pos=len(gap); M={}
for n,(L,g) in B.items():
    M[n]=[]
    for x in L: x=x/np.abs(x).max()*g; M[n].append([round(pos/SR,4),round(len(x)/SR,4)]); out+=[x.astype(np.float32),gap]; pos+=len(x)+len(gap)
a=np.concatenate(out); w=wave.open(P+'/assets/audio/sfx.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes()); w.close()
open(P+'/js/ui/sfx-map.js','w').write('// tools/sfx.py 가 만든 파일. 이름: [[시작 초, 길이 초], ...] (여러 개면 번갈아 재생)\nexport const SFX = {\n'+''.join(f'  {k}: {json.dumps(v)},\n' for k,v in M.items())+'};\n'); print(len(a)/SR,'초',{k:len(v) for k,v in M.items()})
