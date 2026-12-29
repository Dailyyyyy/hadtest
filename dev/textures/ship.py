# Tone of the picture already in the tour, more detail; writes web/tex/hd (close up) and the few small ones that change
import cv2,numpy as np,os
T='/home/user/hadtest/web/tex/'; H=T+'hd/'; os.makedirs(H,exist_ok=True); O='stu/out/'
def W(p,i,q=82): cv2.imwrite(p,i,[cv2.IMWRITE_WEBP_QUALITY if p.endswith('webp') else 1,q])
def like(n,b,strong=True): # same overall tone as before
    a=cv2.imread(T+n+'.jpg').astype('f'); h,w=b.shape[:2]; a=cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC); s=w/14; b=b.astype('f'); g=(cv2.GaussianBlur(a,(0,0),s)+4)/(cv2.GaussianBlur(b,(0,0),s)+4); return np.clip(b*np.clip(g,.5,2),0,255).astype(np.uint8)
def sharp(b,s=1.1,k=.5): b=b.astype('f'); return np.clip(b+k*(b-cv2.GaussianBlur(b,(0,0),s)),0,255).astype(np.uint8)
for n in 'L1 L2 R1 R2 R3 P1 P2 W2 W3 D1'.split(): W(H+n+'.webp',cv2.imread(O+n+'.png'),80)
W(H+'text.webp',cv2.imread(O+'text.png'),82)
for n in('rel1','rel2'): W(H+n+'.webp',cv2.resize(cv2.imread(O+n+'.png'),None,fx=.8,fy=.8,interpolation=3),80)
for n in('blue','chestf','ac'): W(H+n+'.webp',like(n,cv2.imread(O+n+'.png')),80)
W(H+'niche.webp',cv2.imread(O+'niche_v.png'),80)
from_=lambda n:cv2.resize(cv2.imread(O+n+'_v.png'),cv2.imread(T+n+'.jpg').shape[1::-1],interpolation=3)
nb=from_('niche'); pg=cv2.resize(cv2.imread(O+'peg_v.png'),(1000,700),interpolation=3)
P={n:like(n,sharp(cv2.imread(O+n+'_raw.png'))) for n in('painting','draw','photo')}
for n,i in P.items(): W(H+n+'.webp',i,82); W('stu/'+n+'.jpg',cv2.resize(i,cv2.imread(T+n+'.jpg').shape[1::-1],interpolation=3),86)
W('stu/niche.jpg',nb,84); W('stu/peg.jpg',pg,84)
f=cv2.imread('stu/floor.png'); W(T+'floor.jpg',cv2.resize(f,(2048,2048),interpolation=3),80); W(H+'floor.webp',cv2.resize(f,(3072,3072),interpolation=3),72)
