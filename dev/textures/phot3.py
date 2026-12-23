import cv2,numpy as np
T='/home/user/hadtest/web/tex/'; ent,win,kid=[cv2.imread(f'ph/{k}.png') for k in('ent','win','kid')]; k=1512/1500; e=1932/1500; J=[1,84]
def rect(im,q,s,wh,b=cv2.BORDER_REPLICATE):
    return cv2.warpPerspective(im,cv2.getPerspectiveTransform(np.float32(q)*s,np.float32([(0,0),(wh[0],0),wh,(0,wh[1])])),wh,flags=cv2.INTER_LANCZOS4,borderMode=b)
# hanging sign: finish the strip above the photo's edge and the tops of the last letters
SQ=[(1003,90),(1343,-98),(1336,205),(992,346)]; s=rect(ent,SQ,e,(900,680)); ok=rect(np.full(ent.shape,255,np.uint8),SQ,e,(900,680),cv2.BORDER_CONSTANT)[...,0]; ok=cv2.erode(ok,np.ones((5,5)),borderValue=255)
U=0; S=cv2.copyMakeBorder(s,U,0,0,0,cv2.BORDER_REPLICATE); navy=np.median(s[25:70,20:75].reshape(-1,3),0); rng=np.random.default_rng(3)
bad=np.vstack([np.full((U,900),True),ok==0]); n=cv2.GaussianBlur(rng.normal(0,1,bad.shape).astype(np.float32),(0,0),5)*30; S[bad]=np.clip(navy+n[...,None],0,255).astype(np.uint8)[bad]
cream=np.median(s[(s.sum(2)>560)&(ok>0)],0).tolist()
def ln(p,w):cv2.polylines(S,[np.int32(p)+[0,U]],False,cream,w,cv2.LINE_AA)
np.save('ph/ok.npy',ok); cv2.imwrite('ph/sign0.png',S)
ln([(655,150),(706,84)],34); ln([(738,228),(786,84),(826,226)],34)
cv2.imwrite(T+'hang.jpg',cv2.resize(S,(720,608),interpolation=cv2.INTER_AREA),J)
m=cv2.imread('ph/mh.png'); r=m[::-1,::-1]; o2=rect(np.full(ent.shape,255,np.uint8),[(838,1925),(1018,1818),(1283,1945),(1105,2072)],e,(700,700),cv2.BORDER_CONSTANT)[...,0]; w=cv2.erode(o2,np.ones((9,9)),borderValue=255)[...,None]/255.; m=(m*w+r*(1-w)).astype(np.uint8); cv2.imwrite(T+'manhole.jpg',cv2.resize(m,(512,512),interpolation=cv2.INTER_AREA),J)
z=rect(kid,[(1168,925),(1400,1122),(1310,1215),(1078,1018)],k,(900,360)); g=cv2.GaussianBlur(cv2.cvtColor(z,6),(0,0),1.5).astype(np.float32); al=np.clip((112-g)/30,0,1)
nl,lab,st,_=cv2.connectedComponentsWithStats((al>.4).astype(np.uint8)); keep=np.isin(lab,[i for i in range(1,nl) if st[i,4]>3000 and st[i,1]>115 and st[i,1]<320]); keep=cv2.dilate(keep.astype(np.uint8),np.ones((5,5))); al*=keep; al[:134]=0; al[:153,300:410]=0; al[322:]*=(lab[322:]!=lab[345,200]);  print('zoola parts',[tuple(st[i]) for i in range(1,nl) if st[i,4]>3000])
cv2.imwrite(T+'zoola.png',cv2.resize(np.dstack([np.full((*al.shape,3),255,np.uint8),(al*255).astype(np.uint8)]),(600,240),interpolation=cv2.INTER_AREA))
p=cv2.imread('ph/peel.png'); f=.5814; pts=np.float32([(185,45),(205,90),(235,140),(268,170),(262,265),(235,330),(195,430),(160,455),(85,440),(80,380),(125,330),(135,280),(115,215),(130,160),(140,50),(165,75)])/f
mk=np.zeros(p.shape[:2],np.uint8);cv2.fillPoly(mk,[pts.astype(np.int32)],255); n=cv2.GaussianBlur(rng.normal(0,1,mk.shape).astype(np.float32),(0,0),6)*5; mk=np.clip((cv2.GaussianBlur(mk,(0,0),7).astype(np.float32)/255-.5+n*.12)*8+.5,0,1); x0,y0,x1,y1=120,60,480,800
cv2.imwrite(T+'peel.png',cv2.resize(np.dstack([cv2.convertScaleAbs(p,alpha=1.25),(mk*255).astype(np.uint8)])[y0:y1,x0:x1],(240,493),interpolation=cv2.INTER_AREA))
mu=cv2.imread('ph/mural.png'); h,w=mu.shape[:2]; fl=mu[:,::-1]; g=cv2.cvtColor(mu,6); bl=np.zeros((h,w),np.uint8); a=(g<45); a[:, :int(.30*w)]=0; a[:,int(.48*w):]=0; a[:int(.45*h)]=0; bl=cv2.GaussianBlur(cv2.dilate(a.astype(np.uint8)*255,np.ones((25,25))),(0,0),4)[...,None]/255.; mu=mu*(1-bl)+fl*bl
cv2.imwrite(T+'mural.jpg',cv2.resize(mu[int(.02*h):int(.78*h),int(.03*w):int(.96*w)].astype(np.uint8),(640,384)),J)
import sys
if len(sys.argv)>1: cv2.imwrite('ph/s.jpg',np.vstack([cv2.resize(S,(720,608)),cv2.cvtColor(cv2.resize((al*255).astype(np.uint8),(720,288)),8)])); sys.exit()
# stone tile, quilted from clean parts of the facade
fac=cv2.imread('ph/fac.png'); FS=420; X0,H1=-3.4,4.4; Sz=300
def reg(x0,x1,h0,h1): a=fac[int((H1-h1)*FS):int((H1-h0)*FS),int((x0-X0)*FS):int((x1-X0)*FS)]; return cv2.resize(a,None,fx=Sz/FS,fy=Sz/FS,interpolation=cv2.INTER_AREA)
src=[reg(-2.52,-.97,.5,1.35),reg(-.95,-.15,2.92,3.6),reg(.25,1.78,2.35,3.0),reg(-2.5,-1.1,2.35,3.1)]
N=768;B=160;O=64;st=B-O; tile=np.zeros((N,N,3),np.float32); full=np.zeros((N,N),bool)
def seam(E): # vertical minimum cut
    c=E.copy(); 
    for i in range(1,len(c)): q=np.pad(c[i-1],1,constant_values=1e18); c[i]+=np.minimum(np.minimum(q[:-2],q[1:-1]),q[2:])
    j=int(c[-1].argmin()); out=[j]
    for i in range(len(c)-2,-1,-1): l=max(0,j-1); j=l+int(c[i,l:j+2].argmin()); out.append(j)
    return out[::-1]
for by in range(N//st):
  for bx in range(N//st):
    ys=(np.arange(B)+by*st)%N; xs=(np.arange(B)+bx*st)%N; old=tile[np.ix_(ys,xs)]; fm=full[np.ix_(ys,xs)]; best=None
    for _ in range(700 if fm.any() else 1):
        a=src[rng.integers(len(src))]; y=rng.integers(a.shape[0]-B+1); x=rng.integers(a.shape[1]-B+1); c=a[y:y+B,x:x+B].astype(np.float32); er=((cv2.blur(c,(5,5))-cv2.blur(old,(5,5)))**2).sum(2)[fm].mean() if fm.any() else 0
        if best is None or er<best[0]: best=(er,c)
    c=best[1]; E=((c-old)**2).sum(2); use=np.ones((B,B),bool)
    for side in range(4):
        R=np.rot90(E,side); F=np.rot90(fm,side); 
        if not F[B//2-8:B//2+8,:O//2].all(): continue
        s_=seam(R[:,:O]); u=np.ones((B,B),bool)
        for i,j in enumerate(s_): u[i,:j]=False
        use&=np.rot90(u,-side)
    use|=~fm; w=cv2.GaussianBlur(use.astype(np.float32),(0,0),1.6); w[~fm]=1; tile[np.ix_(ys,xs)]=c*w[...,None]+old*(1-w[...,None]); full[np.ix_(ys,xs)]=True
low=cv2.GaussianBlur(np.tile(tile,(3,3,1)),(0,0),40)[N:2*N,N:2*N]; tile=np.clip(tile*(low.mean((0,1))/low),0,255); cv2.imwrite(T+'stone.jpg',tile.astype(np.uint8),J)
# street front: the photo, feathered into the tile so it runs on into the neighbouring wall
P=400; x0,x1,h0,h1=-3.0,2.2,-.04,3.8; W,H=int((x1-x0)*P),int((h1-h0)*P); L=N/Sz
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X=x0+(xx+.5)/P; Y=h1-(yy+.5)/P
base=cv2.remap(np.pad(tile,((2,2),(2,2),(0,0)),mode='wrap').astype(np.float32),((X/L)%1*N+1.5),((1-(Y/L)%1)*N+1.5),cv2.INTER_LINEAR)
ph=cv2.remap(fac,((X-X0)*FS).astype(np.float32),((H1-Y)*FS).astype(np.float32),cv2.INTER_AREA).astype(np.float32); val=(ph.sum(2)>12).astype(np.uint8); val=cv2.morphologyEx(val,cv2.MORPH_CLOSE,np.ones((25,25))); val[:, :8]=0
def cut(a,b,c,d): val[(X>a)&(X<b)&(Y>c)&(Y<d)]=0
cv2.fillPoly(val,[np.int32([((x-x0)*P,(h1-h)*P) for x,h in[(-.42,3.8),(-.42,3.62),(-.16,3.44),(1.3,4.1),(1.3,4.5),(-.4,4.5)]])],0); cut(1.17,9,3.78,9); cut(1.80,9,-1,9)
w=np.clip(cv2.distanceTransform(np.pad(val,1)*1,cv2.DIST_L2,5)[1:-1,1:-1]/70,0,1); w=(w*w*(3-2*w))[...,None]; o=ph*w+base*(1-w)
cv2.imwrite(T+'front.jpg',np.clip(o,0,255).astype(np.uint8),[1,80]); print(o.shape)
a=cv2.imread(T+'front.jpg'); q=lambda f,h:(lambda i:cv2.resize(i,(int(i.shape[1]*h/i.shape[0]),h)))(cv2.imread(T+f)); t2=np.tile(tile.astype(np.uint8),(2,2,1))
R=[cv2.resize(a,(1560,1152)),np.hstack([cv2.resize(t2,(500,500)),q('hang.jpg',500),q('mural.jpg',300).repeat(1,0) if 0 else cv2.resize(q('mural.jpg',300),(500,500))])]
zz=cv2.imread(T+'zoola.png',-1)[...,3];pp=cv2.imread(T+'peel.png',-1);pv=(pp[...,:3]*(pp[...,3:]/255.)+255*(1-pp[...,3:]/255.)).astype(np.uint8); R.append(np.hstack([cv2.cvtColor(zz,8),cv2.resize(pv,(120,240)),cv2.resize(q('manhole.jpg',240),(240,240))]))
mw=max(x.shape[1] for x in R);cv2.imwrite('ph/chk3.jpg',np.vstack([cv2.copyMakeBorder(x,0,0,0,mw-x.shape[1],0) for x in R]))
