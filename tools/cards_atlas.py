# 카드 PNG 35종 -> 4096 아틀라스. 사용: python3 -I tools/cards_atlas.py <PNG폴더> <출력폴더>
import sys,glob,os,cv2,numpy as np
src,out=sys.argv[1:3]
rd=lambda n: cv2.imdecode(np.fromfile(glob.glob(f'{src}/{n}')[0],np.uint8),1)
names=['001_*_뒷면.png']+[f'{i:03d}_*_앞면.png' for i in (1,15,29,33,37,41,45,49,53)]
names+=['057_*_뒷면.png']+[f'{i:03d}_*_앞면.png' for i in range(57,77)]
names+=['077_*_앞면.png','077_*_뒷면.png','089_*_앞면.png','089_*_뒷면.png']
W,H,COL=512,715,8
at=np.zeros((4096,4096,3),np.uint8)
for k,n in enumerate(names):
    im=cv2.resize(rd(n),(W,H),interpolation=cv2.INTER_AREA)
    y,x=(k//COL)*H,(k%COL)*W
    at[y:y+H,x:x+W]=im
at=at[:3576+4]
full=np.zeros((4096,4096,3),np.uint8); full[:3580]=at[:3580]
cv2.imwrite(out+'/cards.webp',full,[cv2.IMWRITE_WEBP_QUALITY,88])
cv2.imwrite(out+'/cards-half.webp',cv2.resize(full,(2048,2048),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,88])
print(len(names))
