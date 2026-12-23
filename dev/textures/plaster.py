# Seamless clean wall plaster, quilted from sharp photos of the studio walls, with every damp mark evened out
import cv2,numpy as np
T='/home/user/hadtest/web/tex/'; import subprocess
old=cv2.imdecode(np.frombuffer(subprocess.check_output(['git','-C','/home/user/hadtest','show','HEAD:web/tex/plaster.jpg']),np.uint8),1); to=old.reshape(-1,3).mean(0); PM=1300
def reg(n,ppm,b): # box in 1200-wide units, ppm = pixels per metre there
    i=cv2.pyrDown(cv2.imread(f'new/{n}.png')); k=2142/1200; x0,y0,x1,y1=[int(v*k) for v in b]; c=cv2.resize(i[y0:y1,x0:x1],None,fx=PM/ppm/k,fy=PM/ppm/k,interpolation=cv2.INTER_AREA).astype(np.float32)
    lo=cv2.GaussianBlur(c,(0,0),30,borderType=cv2.BORDER_REFLECT); d=(c/lo).mean(2,keepdims=True); d=1+(d-1)*(.075/d.std()); return np.clip(d,.62,1.3)
src=[reg(n,p,b) for n,p,b in[('2428',1600,(20,130,375,1240)),('2428',1600,(885,220,1170,1140)),('2428',1600,(520,1180,1140,1400)),('2417',1160,(260,60,760,420))]]
print([s.shape for s in src]); 
def rough(a): # local roughness, to skip chips and scuffs
    a=a.squeeze(); v=cv2.GaussianBlur((a-1)**2,(0,0),14); return v/np.median(v)
rng=np.random.default_rng(5); N,B,O=1280,208,48; st=B-O; tile=np.zeros((N,N),np.float32); full=np.zeros((N,N),bool); src=[s[...,0] if s.ndim==3 else s for s in src]; src=[s for s in src if min(s.shape)>=B]
RF=[rough(a) for a in src]; print(len(src),[round(float(np.percentile(r,99)),1) for r in RF])
def seam(E):
    c=E.copy()
    for i in range(1,len(c)): q=np.pad(c[i-1],1,constant_values=1e18); c[i]+=np.minimum(np.minimum(q[:-2],q[1:-1]),q[2:])
    j=int(c[-1].argmin()); out=[j]
    for i in range(len(c)-2,-1,-1): l=max(0,j-1); j=l+int(c[i,l:j+2].argmin()); out.append(j)
    return out[::-1]
for by in range(N//st):
  for bx in range(N//st):
    ys=(np.arange(B)+by*st)%N; xs=(np.arange(B)+bx*st)%N; o=tile[np.ix_(ys,xs)]; fm=full[np.ix_(ys,xs)]; best=None
    for _ in range(300):
        ai=rng.integers(len(src)); a=src[ai]; y=rng.integers(a.shape[0]-B+1); x=rng.integers(a.shape[1]-B+1); c=a[y:y+B,x:x+B]; pen=max(0,float(RF[ai][y:y+B,x:x+B].max())-3)*.004; c=c[:,::-1] if rng.random()<.5 else c; er=((c-o)**2)[fm].mean() if fm.any() else 0; er+=pen
        if best is None or er<best[0]: best=(er,c)
    c=best[1]; E=(c-o)**2; use=np.ones((B,B),bool)
    for s in range(4):
        R=np.rot90(E,s); F=np.rot90(fm,s)
        if not F[B//2-8:B//2+8,:O//2].all(): continue
        u=np.ones((B,B),bool)
        for i,j in enumerate(seam(R[:,:O].copy())): u[i,:j]=False
        use&=np.rot90(u,-s)
    use|=~fm; w=cv2.GaussianBlur(use.astype(np.float32),(0,0),1.5); w[~fm]=1; tile[np.ix_(ys,xs)]=c*w+o*(1-w); full[np.ix_(ys,xs)]=True
lo=cv2.GaussianBlur(np.tile(tile,(3,3)),(0,0),50)[N:2*N,N:2*N]; t=tile/lo; t=np.where(t<1,1+(t-1)*np.float32(.95),t)[...,None]; dark=np.clip(1-t,0,1); m=np.tile(rng.normal(size=(N,N)).astype(np.float32),(3,3)); m=(cv2.GaussianBlur(m,(0,0),70)[N:2*N,N:2*N]); m2=cv2.GaussianBlur(np.tile(rng.normal(size=(N,N)).astype(np.float32),(3,3)),(0,0),22)[N:2*N,N:2*N]; t=t*(1+.006*m/m.std()+.005*m2/m2.std())[...,None] # soft trowelled tone
out=to*t*(1-dark*np.float32([.25,.08,0])) # pits go a little warm
out*=to/out.reshape(-1,3).mean(0); cv2.imwrite(T+'plaster.jpg',np.clip(out,0,255).astype(np.uint8),[1,86]); print('std',t.std(),'old',old.std())
cv2.imwrite('new/pl.jpg',cv2.resize(np.tile(np.clip(out,0,255).astype(np.uint8),(2,2,1)),(1200,1200),interpolation=cv2.INTER_AREA))
