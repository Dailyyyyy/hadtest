import cv2,numpy as np
rng=np.random.default_rng(3)
F=lambda i:cv2.imread(f'f/{i:03d}.jpg')
def flat(a,s=40,mean=None):
    a=a.astype(np.float32); lo=cv2.GaussianBlur(a,(0,0),s); m=a.reshape(-1,3).mean(0) if mean is None else np.float32(mean)
    return np.clip(a-lo+m,0,255)
def quilt(src,N=1024,p=230,f=36,n=160):
    H,W=src.shape[:2]; out=np.zeros((N,N,3),np.float32); out[:]=src.reshape(-1,3).mean(0)
    w=np.minimum(np.arange(p)+1,np.arange(p)[::-1]+1).clip(0,f)/f; m=np.outer(w,w)[...,None]; m=m*m*(3-2*m)
    for i in range(n):
        y,x=rng.integers(0,H-p+1),rng.integers(0,W-p+1); s=src[y:y+p,x:x+p]
        if rng.random()<.5: s=s[:,::-1]
        ys=(rng.integers(0,N)+np.arange(p))%N; xs=(rng.integers(0,N)+np.arange(p))%N; g=np.ix_(ys,xs); out[g]=out[g]*(1-m)+s*m
    return out
pl=flat(F(36)[0:700,45:325],35)
P=quilt(pl); P=(P-P.mean((0,1)))*1.15+np.array([188,208,220]); cv2.imwrite('web/tex/plaster.jpg',np.clip(P,0,255),[1,86])
g=P.mean(2); cv2.imwrite('web/tex/plaster_b.jpg',np.clip((g-g.mean())*3.2+140,0,255),[1,82])
# ashlar stone
st=flat(F(4)[30:700,0:385],70); Q=quilt(st,1024,200,24,260); S=Q.copy(); H=[0,250,520,760,1024]
for r in range(4):
    y0,y1=H[r],H[r+1]; xs=sorted([(rng.integers(0,200)+k*[430,330,520,390][r])%1024 for k in range([2,3,2,3][r])])
    J=np.zeros((1024,1024),np.float32); cv2.line(J,(0,y0),(1024,y0),1,9); cv2.line(J,(0,1023),(1024,1023),1,5) if r==3 else 0
    for x in xs: cv2.line(J,(int(x),y0),(int(x),y1),1,8)
    J=cv2.GaussianBlur(J,(0,0),3)[...,None]; S=S*(1-J*.33)
    e=[0]+[int(x) for x in xs]+[1024]
    for a,b in zip(e,e[1:]): S[y0:y1,a:b]*=rng.uniform(.9,1.08)
cv2.imwrite('web/tex/stone.jpg',np.clip(S*1.05,0,255),[1,84])
# paver grain
fl=flat(F(34)[430:690,820:1080],30); G=quilt(cv2.resize(fl,(520,520)),512,150,24,120); cv2.imwrite('web/tex/paver.jpg',np.clip((G-G.mean((0,1)))*1.1+215,0,255),[1,84])
# logo
a=cv2.imread('tex/logo.png'); L=a.max(2).astype(np.float32); al=np.clip((92-L)/45,0,1); b=(al>.45).astype(np.uint8)
n,lab,s,_=cv2.connectedComponentsWithStats(b); keep=np.zeros_like(b)
print([tuple(x) for x in s[1:] if x[4]>900])
for i in range(1,n):
    if s[i,4]>2500 : keep[lab==i]=1
al*=cv2.dilate(keep,np.ones((5,5))); al[:, 1000:]=0
cv2.imwrite('web/tex/logo.png',np.dstack([np.full(a.shape,255,np.uint8),(al*255).astype(np.uint8)])); cv2.imwrite('logo_v.jpg',255-(al*255))
# W3 : clear the notice off, mirror clean left border
w=cv2.imread('tex/W3.png'); h_,W_=w.shape[:2]; mask=np.zeros((h_,W_),np.uint8); cv2.fillPoly(mask,[np.int32([(195,300),(440,350),(440,600),(140,600),(150,560)])],1)
left=w[:, ::-1].copy(); left[:,:]=cv2.convertScaleAbs(left); board=w[330:520,60:130].reshape(-1,3).mean(0)
fill=np.zeros_like(w,np.float32)+board; fill+=rng.normal(0,3,fill.shape[:2])[...,None]
bx=70; fill[:, W_-bx:]=w[:, :bx][:, ::-1]; fill[548:,:]=np.maximum(fill[548:,:],np.float32(cv2.imread('tex/W2.png')[548:,:]))
m=cv2.GaussianBlur(mask.astype(np.float32),(0,0),3)[...,None]; cv2.imwrite('tex/W3.png',w*(1-m)+fill*m)
for k in 'R1 R2 R3 D1 L1 L2 P1 W1 W2 W3 niche notice pic blue chestf chestt peg'.split(): cv2.imwrite(f'web/tex/{k}.jpg',cv2.imread(f'tex/{k}.png'),[1,88])
p=cv2.imread('tex/P2b.png');cv2.imwrite('web/tex/P2.jpg',p,[1,88])
T=lambda n,s=600:cv2.resize(cv2.imread(n),(s,s))
cv2.imwrite('m3.jpg',np.hstack([T('web/tex/plaster.jpg'),T('web/tex/stone.jpg'),T('web/tex/paver.jpg',600),T('logo_v.jpg'),cv2.resize(cv2.imread('tex/W3.png'),(440,600))]))
