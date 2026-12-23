import cv2,numpy as np
ent,win,kid,zoo=[cv2.imread(f'ph/{k}.png') for k in('ent','win','kid','zoo')]
def rect(im,q,s,wh,flags=cv2.INTER_LANCZOS4):
    M=cv2.getPerspectiveTransform(np.float32(q)*s,np.float32([(0,0),(wh[0],0),wh,(0,wh[1])])); return cv2.warpPerspective(im,M,wh,flags=flags),M
k=1512/1500; z=2016/2000; e=1932/1500
W,H=1240,740
pz,_=rect(zoo,[(497,105),(870,112),(871,328),(508,324)],z,(W,H)); cv2.imwrite('ph/pz.png',pz)
pk,Mk=rect(kid,[(474,-150),(1091,33),(964,403),(380,206)],k,(W,H))
mk=rect(np.full(kid.shape[:2],255,np.uint8),[(474,-150),(1091,33),(964,403),(380,206)],k,(W,H),cv2.INTER_NEAREST)[0]
s=cv2.SIFT_create(6000);g=lambda a:cv2.cvtColor(a,6)
a,b=s.detectAndCompute(g(pz),None),s.detectAndCompute(g(pk),None)
m=[x for x,y in cv2.BFMatcher().knnMatch(b[1],a[1],k=2) if x.distance<.8*y.distance]
P=np.float32([b[0][x.queryIdx].pt for x in m]);Q=np.float32([a[0][x.trainIdx].pt for x in m]);Hm,inl=cv2.findHomography(P,Q,cv2.RANSAC,6);print('matches',len(m),int(inl.sum()))
pk2=cv2.warpPerspective(kid,Hm@Mk,(W,H),flags=cv2.INTER_LANCZOS4);mk=cv2.warpPerspective(np.full(kid.shape[:2],255,np.uint8),Hm@Mk,(W,H),flags=cv2.INTER_NEAREST)
cv2.imwrite('ph/pk.png',pk2);cv2.imwrite('ph/pm.png',mk)
d,_=rect(kid,[(460,397),(768,494),(656,875),(367,781)],k,(480,600));cv2.imwrite('ph/draw.png',d)
c,_=rect(kid,[(855,529),(1041,592),(943,854),(766,791)],k,(360,500));cv2.imwrite('ph/photo.png',c)
cv2.imwrite('ph/chk1.jpg',np.vstack([np.hstack([pz,pk2]),np.hstack([cv2.resize(x,(W*2//4 if i<2 else W*2//4,740)) for i,x in enumerate([d,c,cv2.cvtColor(mk,8),d])])]))
# facade
VX,VY=2750,950; f=lambda y0,x0,x:VY+(y0-VY)*(VX-x)/(VX-x0)
x0,x1=713,1185;src=np.float32([(x0,f(745,960,x0)),(x1,f(745,960,x1)),(x1,f(1930,x0,x1)),(x0,1930)])*e
S=420;X0,X1,H0,H1=-3.4,4.2,-.1,4.4
to=lambda x,h:((x-X0)*S,(H1-h)*S)
M=cv2.getPerspectiveTransform(src,np.float32([to(-.9,2.5),to(.6,2.5),to(.6,-.04),to(-.9,-.04)]))
np.save('ph/M.npy',M);sz=(int((X1-X0)*S),int((H1-H0)*S))
o=cv2.warpPerspective(ent,M,sz,flags=cv2.INTER_AREA);cv2.imwrite('ph/fac.png',o)
for x in np.arange(-3,4.1,1):cv2.line(o,tuple(map(int,to(x,H1))),tuple(map(int,to(x,H0))),(0,0,255),2)
for h in range(0,5):cv2.line(o,tuple(map(int,to(X0,h))),tuple(map(int,to(X1,h))),(0,0,255),2)
cv2.imwrite('ph/facg.jpg',cv2.resize(o,None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
