# 카드 108장 A4 양면 PDF(v5) -> 게임용 그림판. 사용: python3 tools/cards_atlas.py <PDF> public/assets
# 칸 순서는 public/js/render/cards.js 와 같음: 물품 뒷면, 고양이 뒷면, 물품 그림들(카드 번호 순, 같은 그림은 한 번), 고양이 20, 점수 1·3·5·7
import sys,cv2,numpy as np,pymupdf
d=pymupdf.open(sys.argv[1]); out=sys.argv[2]; mm=72/25.4; W,H=512,715; X0,Y0,DX,DY=8,14,65.5,90.5
def cell(n,back=False):
    s,k=divmod(n-1,9); r,c=divmod(k,3); c=2-c if back else c; q=d[s*2+back]; R=pymupdf.Rect((X0+c*DX)*mm,(Y0+r*DY)*mm,(X0+c*DX+63)*mm,(Y0+r*DY+88)*mm)
    t=' '.join(q.get_text('text',clip=R).split()); p=q.get_pixmap(matrix=pymupdf.Matrix(600/72,600/72),clip=R,alpha=False); a=np.frombuffer(p.samples,np.uint8).reshape(p.h,p.w,3)[:,:,::-1]
    m=6; return cv2.resize(a[m:-m,m:-m],(W,H),interpolation=cv2.INTER_AREA),t
L=[cell(1,True),cell(60,True)]; seen=set()
for n in range(1,60):
    im,t=cell(n)
    if t not in seen: seen.add(t); L.append((im,t))
L+=[cell(n) for n in range(60,80)]+[cell(80),cell(80,True),cell(90),cell(90,True)]
at=np.full((H*8,W*8,3),255,np.uint8)
for i,(im,t) in enumerate(L): r,c=divmod(i,8); at[r*H:r*H+H,c*W:c*W+W]=im
cv2.imwrite(out+'/cards-v5.webp',at,[cv2.IMWRITE_WEBP_QUALITY,88]); cv2.imwrite(out+'/cards-v5-half.webp',cv2.resize(at,(W*4,H*4),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,90]); print(len(L),[t for _,t in L])
