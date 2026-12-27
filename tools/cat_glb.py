# 비닐 토이풍 고양이 피규어를 SDF로 조형 -> GLB (5종이 형태를 공유하고 무늬만 다름)
import numpy as np,json,struct,sys
from skimage.measure import marching_cubes
S=.052
ax=np.arange(-1.75,1.75,S,np.float32); ay=np.arange(-.12,3.75,S,np.float32); az=np.arange(-1.55,1.6,S,np.float32)
def L(v): return np.sqrt((v**2).sum(-1))
def ell(p,c,r):
    q=(p-c); k0=L(q/r); k1=L(q/np.square(r)); return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb=None):
    rb=ra if rb is None else rb; a=np.array(a,np.float32);b=np.array(b,np.float32); ba=b-a
    h=np.clip(((p-a)@ba)/(ba@ba),0,1); return L(p-a-h[...,None]*ba)-(ra+(rb-ra)*h)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
A=lambda *v: np.array(v,np.float32)
def ear(p,s):
    a=cap(p,(s*.72,2.75,0),(s*.86,3.30,-.02),.36,.10); return a
def sdf(p):
    head=ell(p,A(0,2.12,.06),A(1.32,.98,1.02))
    head=smin(head,ell(p,A(0,1.86,.16),A(1.30,.72,.98)),.12)
    e=np.minimum(ear(p,1),ear(p,-1)); head=smin(head,e,.16)
    body=ell(p,A(0,.80,-.06),A(.98,.98,.86)); body=smin(body,ell(p,A(0,.34,.0),A(1.12,.40,.94)),.25)
    d=smin(head,body,.14)
    for s in (1,-1):
        arm=cap(p,(s*.42,1.05,.62),(s*.30,.20,.90),.24,.25); d=smin(d,arm,.10)
        d=smin(d,ell(p,A(s*.82,.20,.72),A(.34,.21,.40)),.10)
    t=1e9
    pts=[(.55,.24,-.85),(1.05,.25,-.80),(1.40,.45,-.60),(1.45,.85,-.50),(1.28,1.15,-.50)]
    for i in range(4): t=np.minimum(t,cap(p,pts[i],pts[i+1],.23-.012*i,.23-.012*(i+1)))
    d=smin(d,t,.10)
    return np.maximum(d,.03-p[...,1])          # 평평한 바닥
g=np.stack(np.meshgrid(ax,ay,az,indexing='ij'),-1)
v,f,_,_=marching_cubes(sdf(g),0,spacing=(S,S,S)); v=(v+[ax[0],ay[0],az[0]]).astype(np.float32); f=f[:,::-1] if True else f
e=.012; n=np.stack([sdf(v+A(*(e if i==j else 0 for j in range(3))))-sdf(v-A(*(e if i==j else 0 for j in range(3)))) for i in range(3)],-1)
n/=np.maximum(L(n)[:,None],1e-6)
a,b,c=v[f[0]]; 
fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); 
if (fn*n[f[:,0]]).sum()<0: f=f[:,::-1]
x,y,z=v.T
srgb=lambda h: np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
sm=lambda e0,e1,t: (lambda q:q*q*(3-2*q))(np.clip((t-e0)/(e1-e0),0,1))
def inner_ear(c):
    m=np.zeros(len(x))
    for s in (1,-1): 
        q=np.sqrt(((x-s*.79)/.20)**2+((y-3.02)/.27)**2); m=np.maximum(m,1-sm(.75,1.0,q))
    m*= (z>.05)*1.; return c+(srgb('f3b7a6')-c)*m[:,None]
def mix(c,col,m): return c+(srgb(col)-c)*np.clip(m,0,1)[:,None]
def base(h): return np.tile(srgb(h),(len(x),1))
blob=lambda cx,cy,cz,r: 1-sm(.92,1.05,np.sqrt((x-cx)**2+(y-cy)**2+(z-cz)**2)/r)
def stripes(c,col,face=True):
    m=np.zeros(len(x)); head=y>1.62
    for k,(cx,w,lo) in enumerate(((0,.085,2.55),(.30,.075,2.66),(-.30,.075,2.66))):      # 이마
        m=np.maximum(m,(1-sm(.8,1.05,np.abs(x-cx*(1+.1*(y-2.6)))/w))*(y>lo)*(z>-.35)*head)
    for yy in (2.18,1.92):                                                             # 볼
        m=np.maximum(m,(1-sm(.75,1.05,np.abs(y-yy-.10*(np.abs(x)-1))/.075))*(np.abs(x)>1.10)*head)
    for yy in (1.22,.90,.58):                                                          # 등
        m=np.maximum(m,(1-sm(.75,1.05,np.abs(y-yy-.12*np.cos(x*2))/.085))*((z<.05)&(np.abs(x)<1.05)|((np.abs(x)>.70)&(z<.45)))*(y<1.45)*(~((x>1.06)&(z<-.2))))
    for zz in (2.55,2.15): m=np.maximum(m,(1-sm(.75,1.05,np.abs(y-zz)/.09))*(z<-.55)*head)
    s=np.hypot(x-1.05,y-.62); ang=np.arctan2(y-.62,x-1.05)
    tail=(x>1.02)&(z<-.22)&(y<1.5); m=np.where(tail,(np.sin(ang*7.5)>.25)*1.,m)
    return mix(c,col,m)
def cheese(): 
    c=base('f3bd57'); c=stripes(c,'df8a30'); c=mix(c,'fdf1d8',(y<.42)*(z>.55)*1.); return mix(c,'fbe6bd',(np.sqrt((x/.62)**2+((y-.85)/.62)**2)<1)*(z>.3)*(y<1.35)*.9)
def white(): return base('fbf6ec')
def mackerel():
    c=base('a3a9b8'); c=stripes(c,'646b80'); c=mix(c,'fbf7f0',(y<.40)*(z>.55)*1.); return mix(c,'d6d9e1',(np.sqrt((x/.62)**2+((y-.85)/.62)**2)<1)*(z>.3)*(y<1.35)*.9)
def calico():
    c=base('fcf6ea'); c=mix(c,'574741',blob(-.95,2.90,-.05,.92)); c=mix(c,'f0a94c',blob(.98,2.90,-.05,.86))
    c=mix(c,'f0a94c',blob(-1.0,.95,-.35,.62)); c=mix(c,'574741',blob(.55,1.0,-.95,.62))
    t=(x>1.02)&(z<-.22)&(y<1.5); return mix(c,'574741',t*(y>.62)*1.)
def tuxedo():
    c=base('4b3d3a'); w=np.abs(x)<np.interp(y,[1.15,1.75,2.10,2.72],[.95,.78,.44,.02]); c=mix(c,'fdf8f0',w*(y>1.28)*(z>.4)*1.)
    c=mix(c,'fdf8f0',(np.abs(x)<np.interp(y,[.55,1.0,1.4],[.03,.34,.62]))*(z>.3)*(y>.5)*(y<1.45)); return mix(c,'fdf8f0',(y<.40)*(z>.62)*1.)
kinds=[('cheese',cheese),('white',white),('mackerel',mackerel),('calico',calico),('tuxedo',tuxedo)]
# 얼굴 부품 (눈/코/입/볼 수염)
FV,FN,FC,FI=[],[],[],[]; off=0
def add(vv,nn,ii,c):
    global off
    FV.append(vv);FN.append(nn);FC.append(np.tile(srgb(c),(len(vv),1)));FI.append(ii+off);off+=len(vv)
def front(px,py):
    zz=np.linspace(1.5,.2,1300,dtype=np.float32); d=sdf(np.stack([np.full_like(zz,px),np.full_like(zz,py),zz],-1)); i=np.argmax(d<0); return zz[i]
def grad(p):
    p=A(*p); q=A(*[float(sdf((p+e*np.eye(3,dtype=np.float32)[i])[None])[0]-sdf((p-e*np.eye(3,dtype=np.float32)[i])[None])[0]) for i in range(3)]); return q/np.linalg.norm(q)
def ellip(c,r,col,nu=20,nv=12):
    u=np.linspace(0,2*np.pi,nu+1);w=np.linspace(0,np.pi,nv+1);U,W=np.meshgrid(u,w); s=np.stack([np.sin(W)*np.cos(U),np.cos(W),np.sin(W)*np.sin(U)],-1).reshape(-1,3)
    n_=grad(c); up=A(0,1,0); r_=np.cross(up,n_); r_/=np.linalg.norm(r_); u_=np.cross(n_,r_); M=np.stack([r_,u_,n_],1)
    vv=(s*r)@M.T+c; nn=s/np.array(r); nn/=np.linalg.norm(nn,axis=1,keepdims=True); nn=nn@M.T
    i=[]; 
    for a_ in range(nv):
        for b_ in range(nu): k=a_*(nu+1)+b_; i+=[k,k+1,k+nu+1,k+1,k+nu+2,k+nu+1]
    add(vv,nn,np.array(i).reshape(-1,3)[:,::1],col)
def tube(pts,r,col,ns=8):
    P=np.array([[px,py,front(px,py)+.004] for px,py in pts]); V,N,I=[],[],[]
    for k,pp in enumerate(P):
        t=P[min(k+1,len(P)-1)]-P[max(k-1,0)]; t/=np.linalg.norm(t); g_=grad(pp); b_=np.cross(t,g_); rr=r*(.55 if k in(0,len(P)-1) else 1)
        for j in range(ns): q=2*np.pi*j/ns; d_=np.cos(q)*b_+np.sin(q)*g_; V.append(pp+d_*rr);N.append(d_)
    for k in range(len(P)-1):
        for j in range(ns): a_,b2=k*ns+j,k*ns+(j+1)%ns; I+=[[a_,a_+ns,b2],[b2,a_+ns,b2+ns]]
    add(np.array(V),np.array(N),np.array(I),col)
ink='2e211d'
for s in (1,-1):
    ellip(np.array([s*.52,2.02,front(s*.52,2.02)]),(.098,.122,.045),ink)
    ellip(np.array([s*.52-.03,2.065,front(s*.52,2.065)+.036]),(.026,.030,.014),'fffdf8',10,6)
    tube([(s*(.80+.03*i+.0),1.86+.012*i) for i in range(6)],.020,'ee9079'); tube([(s*(.80+.03*i),1.745-.004*i) for i in range(6)],.020,'ee9079')
    th=np.linspace(0,np.pi,9); tube([(s*.075-np.cos(q)*.075,1.845-np.sin(q)*.07) for q in th],.017,ink)
ellip(np.array([0,1.875,front(0,1.875)]),(.052,.036,.03),ink,12,8)
FV,FN,FC,FI=map(np.concatenate,(FV,FN,FC,FI))
fn=np.cross(FV[FI[:,1]]-FV[FI[:,0]],FV[FI[:,2]]-FV[FI[:,0]]); fl=(fn*FN[FI[:,0]]).sum(1)<0; FI[fl]=FI[fl][:,::-1]
# ---- GLB
lin=lambda c: np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
buf=b''; views=[]; acc=[]
def push(arr,ct,ty,norm=False,target=34962,mm=False,stride=None):
    global buf
    while len(buf)%4: buf+=b'\0'
    raw=arr.tobytes(); o=len(buf); buf+=raw
    bv={'buffer':0,'byteOffset':o,'byteLength':len(raw),'target':target}
    if stride: bv['byteStride']=stride
    views.append(bv); cnt=len(arr) if target==34962 else arr.size
    ac={'bufferView':len(views)-1,'componentType':ct,'count':cnt,'type':ty}
    if norm: ac['normalized']=True
    if mm: ac['min']=arr[:,:3].min(0).tolist(); ac['max']=arr[:,:3].max(0).tolist()
    acc.append(ac); return len(acc)-1
Q=4.0
def pos(v_): q=np.zeros((len(v_),4),np.int16); q[:,:3]=np.round(v_/Q*32767); 
def geo(v_,n_,f_):
    q=np.zeros((len(v_),4),np.int16); q[:,:3]=np.round(v_/Q*32767)
    m=np.zeros((len(v_),4),np.int8); m[:,:3]=np.round(n_*127)
    o=len(views); P_=push(q,5122,'VEC3',True,mm=True,stride=8); N_=push(m,5120,'VEC3',True,stride=4)
    t=np.uint16 if len(v_)<65536 else np.uint32
    return P_,N_,push(f_.astype(t).reshape(-1),5123 if t is np.uint16 else 5125,'SCALAR',target=34963)
def colr(c): q=np.full((len(c),4),255,np.uint8); q[:,:3]=np.round(lin(np.clip(c,0,1))*255); return push(q,5121,'VEC4',True)
gb=geo(v,n,f); gf=geo(FV,FN,FI); cf=colr(FC); meshes=[];nodes=[]
for k,(nm,fnc) in enumerate(kinds):
    c=inner_ear(fnc())
    meshes.append({'name':nm,'primitives':[{'attributes':{'POSITION':gb[0],'NORMAL':gb[1],'COLOR_0':colr(c)},'indices':gb[2],'material':0},{'attributes':{'POSITION':gf[0],'NORMAL':gf[1],'COLOR_0':cf},'indices':gf[2],'material':1}]})
    nodes.append({'name':nm,'mesh':k,'scale':[Q,Q,Q]})
g={'asset':{'version':'2.0','generator':'cat_glb.py'},'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],'scene':0,'scenes':[{'nodes':list(range(5))}],'nodes':nodes,'meshes':meshes,
 'materials':[{'name':'vinyl','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.46}},{'name':'paint','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.26}}],
 'buffers':[{'byteLength':0}],'bufferViews':views,'accessors':acc}
while len(buf)%4: buf+=b'\0'
g['buffers'][0]['byteLength']=len(buf); j=json.dumps(g,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
open(sys.argv[1],'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x4E4942)+buf)
print(len(v),len(f),len(FV))
