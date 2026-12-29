# Where the video shows a wall or floor only from afar, its stones are soft. Their large shapes and colours stay as filmed;
# the fine relief on them is laid over from sharply filmed stone of the same street that looks alike when made as soft.
import cv2,numpy as np,os
SRC=dict(old=['on1','on3','ow2','ob2','oa1','an1'],pave=['og1','og2','tg','gs','lg1','eg2'],cut=['n1','n2','raf','w3','ls1','w2'],cast=['tb','td','oe','os1'])   # rough old walls, paving, dressed stone, cast walls
KIND={}
for k,N in dict(old='an1 an2 co0 co1 co2 co3 co4 co5 co6 co7 co8 co9 oa1 oa2 on3 ow1 ow2 or2T gp oc0s oc0 oc1s oc2s oc3s oc4s oc5s',pave='gc1 gc2 gp1 gp2 gp0 gs1 gs2 gG gg gt lg1 lg2 og1 og2 tg eg gal lu0 lu1 lu2 lgg',cut='hw1 gF ln1e on2 on5 pl0 pl1 pl2 pl3 pl4 pl5 pl6 pr0 pr1 frA frB frC frD frE frF frG frH ln1 ls1 ls2 gK gL gW gM gR w1 w7 w8 gc gq muR p0r p6w pi0 pi1 pi2 pi3 pi4 pi5 pi6',cast='os1 os2 pa3 ta tb tc td tw oe hr2').items():
    for n in N.split(): KIND[n]=k
B,ST,S0=32,16,4.0
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def fine(a): return np.sqrt(G((a-G(a,2))**2,14))/(G(a,14)+12)*100   # how much fine detail there is, against brightness
_l={}
def library(kind,ppm,P,n=36000):
    k=(kind,round(ppm/12)); 
    if k in _l: return _l[k]
    rng=np.random.default_rng(4); D=[];H=[];C=[]
    for s in SRC[kind]:
        a=cv2.imread(f'tex/{s}.png'); m=cv2.imread(f'tex/{s}.m.png',0)
        if a is None: continue
        V=P[s]['V']; j=2 if P[s].get('floor') else 1; p=a.shape[0]/max(V[:,j].max()-V[:,j].min(),.1); q=ppm/p
        if q>1.35: continue
        if abs(q-1)>.03: a=cv2.resize(a,None,fx=q,fy=q,interpolation=cv2.INTER_AREA if q<1 else cv2.INTER_CUBIC); m=cv2.resize(m,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_NEAREST)
        g=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype('f'); f=fine(g); ok=cv2.erode((m>13).astype(np.uint8),np.ones((B+9,B+9),np.uint8)); lo=G(g,S0); hi=g-lo; h_,w_=g.shape
        if h_<B*3 or w_<B*3: continue
        y=rng.integers(0,h_-B,60000); x=rng.integers(0,w_-B,60000); c=(y+B//2,x+B//2); v=f[c]; t=np.percentile(f[ok>0],55) if ok.any() else 9e9; z=np.where((ok[c]>0)&(v>max(6,t))&(v<max(18,np.percentile(f[ok>0],97))) )[0][:n//len(SRC[kind])] if ok.any() else []
        for i in z:
            b=slice(y[i],y[i]+B),slice(x[i],x[i]+B); q_=hi[b]/(lo[b].mean()+12)
            if q_.max()>.3 or q_.std()>.11: continue
            D.append(lo[b][2::4,2::4]); H.append(hi[b].astype('f2')); C.append(lo[b].mean())
    if len(D)<500: _l[k]=None; return None
    D=np.array(D,'f'); H=np.array(H,'f2'); C=np.array(C,'f'); D=np.concatenate([D,D[:,:,::-1]]); H=np.concatenate([H,H[:,:,::-1]]); C=np.r_[C,C]
    H/=(C+12).astype('f2')[:,None,None]; D=(D/(C+12)[:,None,None]).reshape(len(D),-1); D-=D.mean(1,keepdims=True); e=np.linalg.norm(D,axis=1); _l[k]=(D,H,e,H.astype('f').std((1,2)) if len(H)<9 else np.concatenate([H[i:i+4000].astype('f').std((1,2)) for i in range(0,len(H),4000)])); return _l[k]
def enrich(a,n,P,ppm,force=1.):
    kind=KIND.get(n); L=library(kind,ppm,P) if kind else None
    if L is None: return a
    D,H,e,sd=L; g=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype('f'); h_,w_=g.shape
    if min(h_,w_)<B*2: return a
    lo=G(g,S0); f=fine(g); goal=np.median(sd)*100*.62; need=np.clip(1-f/goal,0,1)**.7*force; dark=np.clip((lo-22)/30,0,1); need=need*dark; need=G(need,8)
    ys=np.r_[np.arange(0,h_-B,ST),h_-B]; xs=np.r_[np.arange(0,w_-B,ST),w_-B]; out=np.zeros((h_,w_),'f'); ww=np.zeros((h_,w_),'f')+1e-6; win=np.outer(np.hanning(B+2)[1:-1],np.hanning(B+2)[1:-1]).astype('f'); e2=e**2; rng=np.random.default_rng(1); used=np.zeros(len(D),'f'); flat_=None
    for y in ys:
        X=[x for x in xs if need[y:y+B,x:x+B].max()>.06]
        if not X: continue
        Q=np.array([lo[y:y+B,x:x+B][2::4,2::4] for x in X],'f'); m=Q.mean((1,2)); Q=(Q/(m+12)[:,None,None]).reshape(len(X),-1); Q-=Q.mean(1,keepdims=True); d=e2[None]-2*Q@D.T; d+=used[None]*(.0012+.06*(Q**2).sum(1,keepdims=True)); K=np.argpartition(d,12,axis=1)[:,:12]
        for x,k in zip(X,K):
            b=slice(y,y+B),slice(x,x+B); w=ww[b]; c=out[b]/w; o=w>.05
            if o.sum()>60: s=((H[k].astype('f')-c)**2*o).sum((1,2))/o.sum()/(np.median(sd)**2)+d[X.index(x)][k]*0+rng.random(len(k))*.15+used[k]*.12; j=k[int(s.argmin())]
            else: j=k[rng.integers(len(k))]
            used[j]+=1; used[(j+len(D)//2)%len(D)]+=1; out[b]+=H[j]*win; ww[b]+=win
    r=out/ww; r*=1.18; r=np.where(r>.1,.1+.3*(r-.1),np.where(r<-.26,-.26+.4*(r+.26),r))*(.6 if n[:2] in('co','oc') else 1); hf=r*(lo+12); t=np.clip(a.astype('f')+(hf*need)[...,None]*np.float32([.96,1,1.03]),0,255); return t.astype(np.uint8)
if __name__=='__main__':
    import sys; from model import P; import time
    for n in sys.argv[1:]:
        t=time.time(); a=cv2.imread(f'tex/{n}.png'); V=P[n]['V']; j=2 if P[n].get('floor') else 1; p=a.shape[0]/(V[:,j].max()-V[:,j].min()); b=enrich(a,n,P,p); m=cv2.imread(f'tex/{n}.m.png',0); H,W=m.shape; y=int(np.argmax(cv2.boxFilter((m>13).astype('f'),-1,(601,501)).sum(1)[250:-250] if H>520 else [0])); x=W//3
        c=lambda q:q[y:y+560,x:x+800]; cv2.imwrite(f'../qa/d_{n}.jpg',np.vstack([c(a),c(b)])); print(n,round(p),a.shape,round(time.time()-t,1))
