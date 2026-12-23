import cv2,numpy as np
from cam2 import *
T='/home/user/hadtest/web/tex/'; C=cams(); I={n:cv2.pyrDown(cv2.imread(f'new/{n}.png')) for n in('2414','2415')}; s=2142/1200
tile=cv2.imread(T+'stone.jpg').astype(np.float32); J=[1,82]
def lowflat(c,m,sig,to): # even out haze and exposure
    m=m.astype(np.float32); lo=cv2.GaussianBlur(c*m[...,None],(0,0),sig)/np.maximum(cv2.GaussianBlur(m,(0,0),sig),1e-3)[...,None]; return c*(to/np.maximum(lo,20))**.8
# paving, both photos lined up on the drain channel
def g(n,dx): return rect(C[n],I[n],lambda u,v:(-4+u*6.4-dx,u*0,-8.3+(1-v)*3.1),1920,930,s).astype(np.float32)
a,b=g('2414',.47),g('2415',-.35); X=np.arange(1920); Y=np.arange(930)
def sh(c,f): xx,yy=np.meshgrid(X.astype(np.float32),Y.astype(np.float32)); return cv2.remap(c,xx,yy+f(xx/1.5).astype(np.float32)*1.5,cv2.INTER_LINEAR)
a=sh(a,lambda x:(322-.056*x)-255); b=sh(b,lambda x:(225+.034*x)-255); a=a[:,68:1725];b=b[:,68:1725]; a,b=a[45:850],b[45:850]
to=np.median(b[200:600,900:1500],(0,1)); fa,fb=(lowflat(c,c.sum(2)>20,70,to) for c in(a,b)); w=np.clip((np.arange(a.shape[1])-640)/60,0,1)[None,:,None]; gr=fa*(1-w)+fb*w
cp=gr[:150,300:560].copy(); k=np.zeros((150,260),np.float32); cv2.fillPoly(k,[np.int32([(-20,-20),(240,-20),(235,40),(120,105),(-20,130)])],1); k=cv2.GaussianBlur(k,(0,0),7)[...,None]; gr[:150,:260]=gr[:150,:260]*(1-k)+cp*k; gr=gr[34:738]
cv2.imwrite(T+'street.jpg',np.clip(gr,0,255).astype(np.uint8),J); print('street',gr.shape)
# opposite wall
P=1.4; W,H=int(1280*P),int(932*P)
r=rect(C['2414'],I['2414'],lambda u,v:(2-u*7-.47,5-v*5.1,-8.3+.1*(2-u*7)),W,H,s).astype(np.float32); l=rect(C['2415'],I['2415'],lambda u,v:(2-u*7+.35,5-v*5.1,u*0-8.1),W,H,s).astype(np.float32); q=W/1179
r=cv2.warpAffine(r,np.float32([[1,-.085,.085*H],[0,1,0]]),(W,H)); l=l[:,int(75*q):int(690*q)]; r=r[:,int(430*q):int(1035*q)]; o=np.hstack([l,r]); vm=lambda n,f:rect(C[n],np.full_like(I[n],255),f,W,H,s)[...,0]
mr=cv2.warpAffine(vm('2414',lambda u,v:(2-u*7-.47,5-v*5.1,-8.3+.1*(2-u*7))),np.float32([[1,-.085,.085*H],[0,1,0]]),(W,H))[:,int(430*q):int(1035*q)]; ml=vm('2415',lambda u,v:(2-u*7+.35,5-v*5.1,u*0-8.1))[:,int(75*q):int(690*q)]; m=(np.hstack([ml,mr])>250).astype(np.uint8); m[:, :6]=0; m[:,-6:]=0; m[-3:]=1
d=np.clip(cv2.distanceTransform(cv2.copyMakeBorder(m,1,0,1,1,cv2.BORDER_CONSTANT,value=0),cv2.DIST_L2,5)[1:,1:-1]/45,0,1)[...,None]; t=np.tile(cv2.resize(tile,(470,470)),(4,6,1))[:o.shape[0],:o.shape[1]]; t=t*(np.median(o[m>0],0)*1.1/t.mean((0,1))); o=o*d+t*(1-d); cv2.imwrite(T+'opp.jpg',np.clip(o*1.12,0,255).astype(np.uint8),J); print('opp',o.shape,'metres',o.shape[1]/(W/7),'seam',l.shape[1]/o.shape[1])
# the two street ends
def ew(n,X,d0,d1,h1): return rect(C[n],I[n],lambda u,v:(u*0+X,h1-v*(h1+.3),d0+u*(d1-d0)),700,1000,s)
e=ew('2414',8,-4.4,-9,9).astype(np.float32); base=lambda x:np.interp(x,[0,60,225,300],[962,945,868,868]); wallc=e.copy()
for x in list(range(0,192))+list(range(222,300)):
    yb=int(base(x)); y0=(700 if x<192 else 755); y1=(785 if x<192 else 797); n=yb-y1+0; src=e[y0:y1,x]; idx=np.arange(n); k=idx%(2*(y1-y0)); k=np.where(k<y1-y0,y1-y0-1-k,k-(y1-y0)); wallc[y1:yb,x]=src[k]
    gx=min(699,x+(195 if x<192 else 75)); wallc[yb:995,x]=e[yb:995,gx]
k=np.zeros((1000,700),np.float32); k[780:1000,0:186]=1; k[796:884,226:292]=1; k=cv2.GaussianBlur(k,(0,0),4)[...,None]; e=e*(1-k)+wallc*k
f=ew('2415',-8,-9,-4.4,9).astype(np.float32); e=e[:,130:575]; f=f[:,125:570]
for n,c in(('endE',e),('endW',f)): cv2.imwrite(T+n+'.jpg',np.clip(c,0,255).astype(np.uint8),[1,85])
# signs, now complete in the photos
def flat(q,wh,hz=0):
    c=cv2.warpPerspective(I['2415'],cv2.getPerspectiveTransform(np.float32(q)*s,np.float32([(0,0),(wh[0],0),wh,(0,wh[1])])),wh,flags=cv2.INTER_AREA).astype(np.float32); return np.clip((c-hz)*255/(235-hz),0,255).astype(np.uint8)
h=flat([(718,207),(905,197),(906,334),(720,339)],(680,520),62); n=flat([(664,414),(785,404),(785,478),(666,485)],(480,290),40); g=h.mean(2,keepdims=True); h=np.clip((g+(h-g)*.5)*[.86,.86,.84],0,255); h=np.where(g>150,np.clip(h*[.85,1.12,1.16],0,255),h*.8).astype(np.uint8); cv2.imwrite(T+'hang.jpg',h,J); cv2.imwrite(T+'sign2.jpg',n,J)
L=lambda i,h:cv2.resize(i,(int(i.shape[1]*h/i.shape[0]),h)); rd=lambda n:cv2.imread(T+n+'.jpg'); R=[L(rd('street'),600),L(rd('opp'),700),np.hstack([L(rd(n),700) for n in('endE','endW')]+[cv2.copyMakeBorder(np.vstack([cv2.resize(h,(500,380)),cv2.resize(n,(500,300))]),0,20,0,0,0)])]
mw=max(x.shape[1] for x in R); cv2.imwrite('new/chk4.jpg',np.vstack([cv2.copyMakeBorder(x,0,0,0,mw-x.shape[1],0) for x in R]))
