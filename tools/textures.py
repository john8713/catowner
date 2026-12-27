# 나무·펠트·리넨 종이 질감을 절차적으로 생성
import numpy as np,cv2,sys
out=sys.argv[1]; rng=np.random.default_rng(7)
def noise(h,w,fy,fx,seed,oct=4,g=.5):
    r=np.random.default_rng(seed); o=np.zeros((h,w),np.float32); a=1;s=0
    for k in range(oct):
        ny,nx=max(1,int(fy*2**k)),max(1,int(fx*2**k))
        t=r.random((ny,nx),dtype=np.float32); t=np.pad(t,2,mode='wrap')
        m=cv2.resize(t,None,fx=w/nx,fy=h/ny,interpolation=cv2.INTER_CUBIC)
        py,px=int(round(2*h/ny)),int(round(2*w/nx)); m=m[py:py+h,px:px+w]
        o+=a*m; s+=a; a*=g
    return o/s
def normal(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    n=np.dstack([np.ones_like(h),gy,-gx]); n/=np.linalg.norm(n,axis=2,keepdims=True)  # BGR = z,y,x
    return ((n*.5+.5)*255).astype(np.uint8)
N=2048; P=8; pw=N//P
col=np.zeros((N,N,3),np.float32); hgt=np.zeros((N,N),np.float32); rgh=np.zeros((N,N),np.float32)
dark=np.array([42,74,118],np.float32); mid=np.array([74,120,170],np.float32); light=np.array([112,160,205],np.float32)
for p in range(P):
    y=np.arange(N,dtype=np.float32)[None,:].repeat(pw,0)   # 결 방향 = x
    x=(np.arange(pw,dtype=np.float32)[:,None].repeat(N,1)-pw/2)/pw
    s=100+p*13
    wob=noise(pw,N,1,3,s,3)-.5; wob2=noise(pw,N,2,2,s+1,3)-.5
    cx=rng.uniform(-.5,.5); depth=rng.uniform(.25,.95)
    d=depth+.35*wob2+.10*np.sin(y/N*2*np.pi+p)
    r=np.sqrt((x-cx+.22*wob)**2+d**2)
    ring=(r*rng.uniform(17,24))%1.0
    g=np.where(ring<.78,ring/.78,(1-ring)/.22)**1.7
    fib=noise(pw,N,pw/3,10,s+2,2); pores=noise(pw,N,pw/2.2,46,s+3,1)
    po=np.clip((pores-.70)*5,0,1)*(.35+.65*g)
    tone=noise(pw,N,1,2,s+4,2)
    v=np.clip(.62-.42*g+.24*(fib-.5)+.22*(tone-.5)+rng.uniform(-.07,.07),0,1)[...,None]
    c=np.where(v<.5,dark+(mid-dark)*v*2,mid+(light-mid)*(v*2-1))
    c=c*(1-.38*po[...,None])
    e=np.minimum(np.arange(pw),np.arange(pw)[::-1]).astype(np.float32)[:,None]
    gap=np.clip(1-e/2.2,0,1); bev=np.clip(1-e/7,0,1)
    c=c*(1-.62*gap[...,None])*(1-.10*bev[...,None])
    a,b=p*pw,(p+1)*pw
    col[a:b]=c; hgt[a:b]=-.45*po-.18*g+.12*fib-1.6*bev**2-1.5*gap; rgh[a:b]=np.clip(.52+.16*g+.2*po+.12*(fib-.5)+.25*gap,0,1)
cv2.imwrite(out+'/wood.webp',np.clip(col,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
cv2.imwrite(out+'/wood-n.webp',normal(hgt,1.3),[cv2.IMWRITE_WEBP_QUALITY,84])
z=np.zeros_like(rgh); cv2.imwrite(out+'/wood-r.webp',cv2.resize((np.dstack([z,rgh,z])*255).astype(np.uint8),(1024,1024),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,80])
# 펠트: 짧은 섬유를 이어지는 타일로
M=512; f=np.zeros((M,M),np.float32); r2=np.random.default_rng(3)
for i in range(9000):
    L=r2.uniform(8,26); a=r2.uniform(0,np.pi); px,py=r2.uniform(0,M,2); b=r2.uniform(-.25,.25)
    pts=[]; 
    for t in np.linspace(0,1,5): pts.append((px+np.cos(a+b*t*3)*L*t,py+np.sin(a+b*t*3)*L*t))
    v=float(r2.uniform(.25,1))
    for ox in (-M,0,M):
        if px+ox<-30 or px+ox>M+30: continue
        for oy in (-M,0,M):
            if py+oy<-30 or py+oy>M+30: continue
            cv2.polylines(f,[np.int32((np.array(pts)+[ox,oy])*16)],False,v,1,cv2.LINE_AA,4)
f=cv2.GaussianBlur(np.pad(f,8,mode='wrap'),(0,0),.7)[8:-8,8:-8]; low=noise(M,M,6,6,55,3)
h=f+.5*low; cv2.imwrite(out+'/felt-n.webp',normal(h,1.5),[cv2.IMWRITE_WEBP_QUALITY,82])
cv2.imwrite(out+'/felt.webp',np.clip(196+46*(f-f.mean())+34*(low-.5),0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
# 리넨 코팅지
K=256; yy,xx=np.mgrid[0:K,0:K].astype(np.float32); q=2*np.pi/8
lin=np.maximum(np.sin(xx*q)*((np.floor(yy/8)%2)*.4+.6),np.sin(yy*q)*((np.floor(xx/8)%2)*.4+.6))+.35*(noise(K,K,40,40,9,2)-.5)
cv2.imwrite(out+'/linen-n.webp',normal(lin,.35),[cv2.IMWRITE_WEBP_QUALITY,86])
