# paints the surfaces of model.py from the frames that see them best: python paint.py [names or zones...]
import sys,os,time
from geo import *; import model; from model import P; import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from scipy.ndimage import gaussian_filter
cv2.setNumThreads(1); os.makedirs('tex',exist_ok=True)
CEN={n:centre(n) for n in IM}; HD={n:heading(n) for n in IM}; EX=set(model.EX)
def scene(skip):
    V=[];F=[];n=0
    for k_,p in P.items():
        if k_ in skip or p.get('ghost') or p.get('rail'): continue
        V.append(p['V']);F.append(p['F']+n);n+=len(p['V'])
    return RayMeshIntersector(trimesh.Trimesh(np.vstack(V),np.vstack(F),process=False))
def green(I): h=cv2.cvtColor(I,cv2.COLOR_BGR2HSV); H,S_,V_=cv2.split(h); m=((H>32)&(H<92)&(S_>70)); return cv2.dilate(m.astype(np.uint8),np.ones((5,5),np.uint8))
def paint(name,keepmax=22):
    p=P[name]; W,H,f=p['W'],p['H'],p['f']; ppm=p.get('_ppm',140); nu=int(np.clip(W/22,8,170)); nv=int(np.clip(H/22,6,110))
    uu=np.arange(nu+1)/nu; vv=np.arange(nv+1)/nv; X=np.array([[f(a,b) for a in uu] for b in vv],float); du=np.gradient(X,axis=1); dv=np.gradient(X,axis=0); N=np.cross(du,dv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; mpp=np.linalg.norm(du,axis=-1)*nu/W
    RI=scene([name]+list(p.get('skip',[]))); c0=X.reshape(-1,3); far=p.get('far',15); out=[]; sig=[]; fr=p.get('fr'); sub=c0[::max(1,len(c0)//60)]
    for n in IM:
        if n in EX or (fr and not (n[0] in fr if isinstance(fr,str) else n in fr)) or n[0] in 'cp' and not fr: continue
        C=CEN[n]; dd=sub-C; l=np.linalg.norm(dd,axis=1); 
        if not ((l<far)&((dd@HD[n])/l>.45)).any(): continue
        D=C-X; L=np.linalg.norm(D,axis=-1); cs=(D*N).sum(-1)/L; q,z=proj(n,c0); I=img(n); h_,w_=I.shape[:2]; q=q.reshape(X.shape[:2]+(2,)); z=z.reshape(L.shape); ins=(z>.15)&(q[...,0]>4)&(q[...,1]>4)&(q[...,0]<w_-5)&(q[...,1]<h_-5)&(L<far)
        if ins.sum()<4: continue
        res=cam(n)[2]/L*np.abs(cs)*mpp; s=np.minimum(res,1.25)*np.abs(cs)**.3/(1+(L/9)**4*.3); s[~ins]=0
        if s.max()<.02: continue
        s=s*(cs*p['side']>0) if p.get('side') else s
        idx=np.where(ins.ravel()&(s.ravel()>0))[0]
        if len(idx)<3: continue
        o=(X+N*np.sign(cs)[...,None]*.03).reshape(-1,3)[idx]; T=C-o; tl=np.linalg.norm(T,axis=1); hm=np.zeros(len(c0),bool); loc,ri,_=RI.intersects_location(o,T/tl[:,None],multiple_hits=False)
        if len(ri): e=np.linalg.norm(loc-o[ri],axis=1); hm[idx[ri[(e<tl[ri]-.08)&(e>p.get('tol',.06))]]]=1
        s=s*(~hm).reshape(L.shape)
        if s.max()<.02: continue
        sig.append((np.sign(cs)*s).sum()); out.append((n,s*1,cs,q))
    if not out: print(name,'NOTHING SEES IT',flush=True); return None
    if not p.get('side') and not p.get('ring'): sg=np.sign(np.sum(sig)); out=[(n,np.where(cs*sg>0,s,0),q) for n,s,cs,q in out]; p['sg']=sg
    else: out=[(n,s,q) for n,s,cs,q in out]
    out=sorted(out,key=lambda o:-o[1].sum())[:260]; keep=[];best=np.zeros_like(out[0][1])
    for r in range(keepmax):
        gain=[np.maximum(s-best*(1.15 if keep else 1),0).sum() for _,s,_ in out]; j=int(np.argmax(gain))
        if gain[j]<best.sum()*.006+1e-6: break
        keep.append(out[j]); best=np.maximum(best,out[j][1])
    ys,xs=np.mgrid[0:H,0:W].astype('f'); gx=(xs+.5)/W*nu; gy=(ys+.5)/H*nv; up=lambda a:cv2.remap(a.astype('f'),gx,gy,cv2.INTER_LINEAR); L=[];Sc=[]
    for n,s,q in keep:
        I=img(n); m=np.stack([up(q[...,0]),up(q[...,1])],-1); w=up(s)*(up((s>0).astype('f'))>.98); ok=w>0
        if not ok.any(): continue
        stp=np.median(np.linalg.norm(np.diff(m,axis=1),axis=-1)[ok[:,1:]]) if ok[:,1:].any() else 1
        src=cv2.GaussianBlur(I,(0,0),min(6,stp*.4)) if stp>1.6 else I; t=cv2.remap(src,m[...,0],m[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f')
        if p.get('nogreen'): w=w*(1-.97*(cv2.remap(green(I),m[...,0],m[...,1],cv2.INTER_LINEAR)>0))
        L.append(t);Sc.append(w)
    if not L: print(name,'nothing left',flush=True); return None
    Sc=np.array(Sc); ref=L[0].copy(); have=Sc[0]>.02
    for t,w in zip(L[1:],Sc[1:]):
        o=have&(w>.02); g=np.ones(3)
        if o.sum()>600: g=np.clip(np.median(ref[o][::7],0)/np.maximum(np.median(t[o][::7],0),4),.72,1.4)
        t*=g; n=(~have)&(w>.02); ref[n]=t[n]; have|=n
    if len(L)>=4 and p.get('robust',1):  # passers-by and things in front
        w4,h4=max(4,W//4),max(4,H//4); A=np.array([cv2.GaussianBlur(cv2.resize(t,(w4,h4),interpolation=cv2.INTER_AREA),(0,0),2) for t in L]); ws=np.array([cv2.resize(w,(w4,h4)) for w in Sc]); med=np.ma.median(np.ma.array(A,mask=np.repeat((ws<.02)[...,None],3,-1)),axis=0).filled(0); cnt=(ws>=.02).sum(0)
        for i in range(len(L)): e=np.abs(A[i]-med).max(-1); Sc[i]*=1-.92*cv2.resize(cv2.GaussianBlur(((e>36)&(cnt>=3)).astype('f'),(0,0),3),(W,H))
    B=np.array([gaussian_filter(w,min(40,min(W,H)*.012+4)) for w in Sc])*(Sc>0); lab=B.argmax(0); lo=np.zeros((H,W,3),'f');hi=lo.copy();a1=np.zeros((H,W),'f')+1e-6;a2=a1.copy()
    for i,t in enumerate(L):
        q=(lab==i).astype('f'); b=cv2.GaussianBlur(q,(0,0),2.5)*(Sc[i]>0); bl=cv2.GaussianBlur(q,(0,0),16)*(Sc[i]>0); lp=cv2.GaussianBlur(t,(0,0),6); lo+=lp*bl[...,None]; hi+=(t-lp)*b[...,None]; a1+=b; a2+=bl
    o=lo/a2[...,None]+hi/a1[...,None]; seen=(Sc.max(0)>0)&(a2>1e-3); print(name,W,H,'from',len(keep),[k_[0] for k_ in keep[:4]],'seen %.0f%%'%(100*seen.mean()),flush=True)
    cv2.imwrite('tex/'+name+'.png',np.clip(o,0,255).astype(np.uint8)); cv2.imwrite('tex/'+name+'.m.png',np.where(seen,np.clip(cv2.GaussianBlur(Sc.max(0),(0,0),4)*200,1,255),0).astype(np.uint8)); return 1
def go(n):
    try: paint(n)
    except Exception as e: print(n,'ERR',repr(e)[:200],flush=True)
if __name__=='__main__':
    from multiprocessing import Pool
    a=sys.argv[1:]; N=[n for n,p in P.items() if not p.get('flat') and not p.get('like') and not p.get('crop') and (not a or n in a or p['zone'] in a or any(x.endswith('*') and n.startswith(x[:-1]) for x in a))]; N.sort(key=lambda n:-P[n]['W']*P[n]['H']); t=time.time()
    with Pool(4) as o: list(o.imap_unordered(go,N,1))
    print('done',len(N),round(time.time()-t))
