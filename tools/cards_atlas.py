# 카드 108장 PNG(번호_..._앞면.png / 뒷면.png) -> 게임용 그림판. 사용: python3 tools/cards_atlas.py <PNG 폴더> public/assets
# 칸 순서는 public/js/render/cards.js 와 같음: 물품 뒷면, 고양이 뒷면, 물품 그림들(카드 번호 순, 같은 이름은 한 번), 고양이 20, 점수 1·3·5·7
import sys,os,cv2,numpy as np
src,out=sys.argv[1:3]; W,H,C,R=512,715,8,5; F={}
for d,_,fs in os.walk(src):
    for f in fs:
        if f[:3].isdigit() and f.endswith('.png'): F[int(f[:3]),'뒷면' in f]=os.path.join(d,f)
def cell(n,back=False):
    f=F[n,back]; a=cv2.imdecode(np.fromfile(f,np.uint8),1); m=max(1,round(a.shape[1]*.004)); return cv2.resize(a[m:-m,m:-m],(W,H),interpolation=cv2.INTER_AREA),os.path.basename(f)[4:-7]
L=[cell(1,True),cell(60,True)]; seen=set()
for n in range(1,60):
    im,t=cell(n)
    if t not in seen: seen.add(t); L.append((im,t))
L+=[cell(n) for n in range(60,80)]+[cell(80),cell(80,True),cell(90),cell(90,True)]
at=np.full((H*R,W*C,3),255,np.uint8)
for i,(im,t) in enumerate(L): r,c=divmod(i,C); at[r*H:r*H+H,c*W:c*W+W]=im
cv2.imwrite(out+'/cards-v8.webp',at,[cv2.IMWRITE_WEBP_QUALITY,88]); cv2.imwrite(out+'/cards-v8-half.webp',cv2.resize(at,(W*C//2,H*R//2),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,90]); print(len(L),[t for _,t in L])
