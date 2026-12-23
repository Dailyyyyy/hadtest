import cv2,numpy as np
ent,win,kid,zoo=[cv2.imread(f'ph/{k}.png') for k in('ent','win','kid','zoo')]
T='/home/user/hadtest/web/tex/'
def rect(im,q,s,wh):
    M=cv2.getPerspectiveTransform(np.float32(q)*s,np.float32([(0,0),(wh[0],0),wh,(0,wh[1])])); return cv2.warpPerspective(im,M,wh,flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
k=1512/1500; z=2016/2000; e=1932/1500; J=[1,86]
# painting: sharp photo, its missing corner from the other photo, tone matched
a,b,m=cv2.imread('ph/pz.png').astype(np.float32),cv2.imread('ph/pk.png').astype(np.float32),cv2.imread('ph/pm.png',0)
m=cv2.erode(m,np.ones((9,9)),borderValue=0); near=(m>0)&(cv2.erode(m,np.ones((161,161)),borderValue=0)==0)&(np.indices(m.shape)[1]<1000)
for c in range(3): a[...,c]*=np.median(b[near][:,c])/np.median(a[near][:,c])
w=np.clip(cv2.distanceTransform(m,cv2.DIST_L2,5)/40,0,1)[...,None]; p=b*w+a*(1-w); cv2.imwrite(T+'painting.jpg',np.clip(p*1.12+4,0,255).astype(np.uint8)[3:-3,3:-6],J)
for n in('draw','photo'):cv2.imwrite(T+n+'.jpg',cv2.convertScaleAbs(cv2.imread(f'ph/{n}.png'),alpha=1.12,beta=4),J)
# showcase W1 from the straight-on photo (coordinates measured on ph/case.png)
f=1600/(int(860*z)-int(410*z)); ox,oy=int(1680*z),int(410*z)
q=np.float32([(234,70),(842,70),(675,1517),(107,1517)])/f+np.float32([ox,oy]); W,H=600,1680
M=cv2.getPerspectiveTransform(q,np.float32([(0,0),(W,0),(W,H),(0,H)])); c=cv2.warpPerspective(zoo,M,(W,H),flags=cv2.INTER_LANCZOS4)
c=np.clip(c.astype(np.float32)*[1.18,1.08,1.05]+3,0,255); c=np.clip(c*1.35-cv2.GaussianBlur(c,(0,0),2.5)*.35,0,255).astype(np.uint8); cv2.imwrite(T+'W1.jpg',c,J)
P={'classic-yeshiva-ring':(430,212),'double-spiral-ring':(535,216),'triple-spiral-ring':(614,208),'thin':(338,310),'ybr':(465,308),'spiral':(565,304),'closed':(655,328),'bagel':(437,688),'flat':(505,692),'domed':(551,580)}
v=c.copy()
for n,(x,y) in P.items():
    u=cv2.perspectiveTransform((np.float32([[(x,y)]])/f+np.float32([ox,oy])),M)[0,0];print(n,(round(float(u[0])/W,3),round(float(u[1])/H,3)));cv2.circle(v,(int(u[0]),int(u[1])),12,(0,0,255),3)
cv2.imwrite('ph/w1v.png',v)
s=rect(ent,[(1003,90),(1341,-30),(1336,205),(992,346)],e,(900,680));cv2.imwrite('ph/sign.png',s)
mh=rect(ent,[(838,1925),(1018,1818),(1283,1945),(1105,2072)],e,(700,700));cv2.imwrite('ph/mh.png',mh)
zl=rect(kid,[(1118,975),(1352,1170),(1310,1215),(1083,1015)],k,(900,200));cv2.imwrite('ph/zoola.png',zl)
pe=rect(kid,[(1240,1470),(1500,1470),(1500,1900),(1240,1900)],k,(520,860));cv2.imwrite('ph/peel.png',pe)
mu=win[int(470*1.288):int(610*1.288),int(660*1.288):int(920*1.288)];cv2.imwrite('ph/mural.png',cv2.resize(mu,None,fx=2.5,fy=2.5,interpolation=cv2.INTER_CUBIC))
def fit(x,h):return cv2.resize(x,(int(x.shape[1]*h/x.shape[0]),h))
R=[np.hstack([fit(x,700) for x in(v,s,mh)]),np.hstack([fit(x,400) for x in(zl,)]),np.hstack([fit(x,500) for x in(pe,cv2.imread('ph/mural.png'),cv2.imread(T+'painting.jpg'))])]
mw=max(x.shape[1] for x in R);cv2.imwrite('ph/chk2.jpg',np.vstack([cv2.copyMakeBorder(x,0,0,0,mw-x.shape[1],0) for x in R]))
