# paints the surfaces of model.py from the frames that see them best: python paint.py [names or zones...]
import sys,os,time,json
from geo import *; import model; from model import P; import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from scipy.ndimage import gaussian_filter
cv2.setNumThreads(1); os.makedirs('tex',exist_ok=True)
HW=json.load(open('hw.json')) if os.path.exists('hw.json') else {}; SH=json.load(open('sharp.json')) if os.path.exists('sharp.json') else {}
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
        D=C-X; L=np.linalg.norm(D,axis=-1); cs=(D*N).sum(-1)/L; q,z=proj(n,c0); h_,w_=(1920,1080) if n[0]=='p' else (1280,720); h_,w_=HW.get(n,(h_,w_)); q=q.reshape(X.shape[:2]+(2,)); z=z.reshape(L.shape); ins=(z>.15)&(q[...,0]>4)&(q[...,1]>4)&(q[...,0]<w_-5)&(q[...,1]<h_-5)&(L<far)
        if ins.sum()<4: continue
        res=cam(n)[2]/L*np.abs(cs)*mpp*p.get('pp',1)*SH.get(n,1); s=np.minimum(res,2.2)*np.abs(cs)**.3/(1+(L/9)**4*.3); s[~ins]=0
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
    if os.environ.get('LIST'): open('need.txt','a').write(''.join(k_[0]+'\n' for k_ in keep)); return 1
    ys,xs=np.mgrid[0:H,0:W].astype('f'); gx=(xs+.5)/W*nu; gy=(ys+.5)/H*nv; up=lambda a:cv2.remap(a.astype('f'),gx,gy,cv2.INTER_LINEAR); L=[];Sc=[]; G=lambda a:cv2.cvtColor(a,cv2.COLOR_BGR2GRAY); ref=have=None; z=min(1,1000/max(W,H)); w2,h2=max(16,int(W*z)),max(16,int(H*z)); sm=lambda a,i=cv2.INTER_AREA:cv2.resize(a,(w2,h2),interpolation=i); moved=0
    for n,s,q in keep:
        I=img(n); k=size(n); m=np.stack([up(q[...,0]),up(q[...,1])],-1); w=up(s)*(up((s>0).astype('f'))>.98); ok=w>0
        if not ok.any(): continue
        stp=np.median(np.linalg.norm(np.diff(m,axis=1),axis=-1)[ok[:,1:]])*k if ok[:,1:].any() else 1
        src=cv2.GaussianBlur(I,(0,0),min(10,stp*.36)) if stp>1.5 else I; grab=lambda m:cv2.remap(src,m[...,0]*k+(k-1)/2,m[...,1]*k+(k-1)/2,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); t=grab(m)
        if ref is None: ref=t.copy(); have=w>.02
        else:
            o=have&(w>.02); g=np.ones(3)
            if o.sum()>600:
                g=np.clip(np.median(ref[o][::7],0)/np.maximum(np.median(t[o][::7],0),4),.72,1.4)
                if min(W,H)>=120 and not p.get('ring') and o.mean()>.02:   # laid exactly over what is there already: no broken joints between two frames
                    A=G(sm(ref)); B=G(np.clip(sm(t)*g,0,255).astype(np.uint8)); O=sm(o.astype('f'))>.95; hp=lambda a:a.astype('f')-cv2.GaussianBlur(a.astype('f'),(0,0),6)
                    dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f=dis.calc(np.where(O,A,0).astype(np.uint8),np.where(O,B,0).astype(np.uint8),None); lim=10
                    c=(O&(np.hypot(f[...,0],f[...,1])<lim)).astype('f')*(cv2.GaussianBlur(np.abs(hp(A)),(0,0),4)>2.5); bl=lambda a,s_:cv2.GaussianBlur(a,(0,0),s_)
                    if c.sum()>400:
                        F=np.zeros_like(f); a=1e-6
                        for s_,e in ((14,1),(40,.05),(140,.002)): F+=bl(f*c[...,None],s_)*e; a=a+bl(c,s_)*e
                        F/=a[...,None]; xx,yy=np.meshgrid(np.arange(w2,dtype='f'),np.arange(h2,dtype='f')); B2=cv2.remap(B,xx+F[...,0],yy+F[...,1],cv2.INTER_LINEAR); e0=np.abs(hp(A)-hp(B))[O].mean(); e1=np.abs(hp(A)-hp(B2))[O].mean()
                        if e1<e0*.94: Fz=cv2.resize(F,(W,H),interpolation=cv2.INTER_LINEAR)/np.float32([w2/W,h2/H]); m=cv2.remap(m,xs+Fz[...,0],ys+Fz[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); t=grab(m); moved+=1
            t=np.clip(t*g,0,255).astype(np.uint8); nw=(~have)&(w>.02); ref[nw]=t[nw]; have|=nw
        if p.get('nogreen'): w=w*(1-.97*(cv2.remap(green(I),m[...,0]*k,m[...,1]*k,cv2.INTER_LINEAR)>0))
        L.append(t);Sc.append(w.astype('f2'))
    if not L: print(name,'nothing left',flush=True); return None
    if len(L)>=4 and p.get('robust',1):  # passers-by and things in front
        w4,h4=max(4,W//6),max(4,H//6); A=np.array([cv2.GaussianBlur(cv2.resize(t,(w4,h4),interpolation=cv2.INTER_AREA).astype('f'),(0,0),2) for t in L]); ws=np.array([cv2.resize(w.astype('f'),(w4,h4)) for w in Sc]); med=np.ma.median(np.ma.array(A,mask=np.repeat((ws<.02)[...,None],3,-1)),axis=0).filled(0); cnt=(ws>=.02).sum(0)
        for i in range(len(L)): e=np.abs(A[i]-med).max(-1); Sc[i]=(Sc[i]*(1-.92*cv2.resize(cv2.GaussianBlur(((e>36)&(cnt>=3)).astype('f'),(0,0),3),(W,H)))).astype('f2')
    sg_=min(60,min(W,H)*.012+5); lab=np.zeros((H,W),np.int16); bst=np.full((H,W),-1,'f')
    for i,w in enumerate(Sc): b=cv2.GaussianBlur(w.astype('f'),(0,0),sg_)*(w>0); q=b>bst; lab[q]=i; bst[q]=b[q]
    lo=np.zeros((H,W,3),'f');hi=lo.copy();a1=np.zeros((H,W),'f')+1e-6;a2=a1.copy(); mx=np.max([w for w in Sc],0).astype('f')
    for i,t in enumerate(L):
        q=(lab==i).astype('f')
        if not q.any(): continue
        t=t.astype('f'); b=cv2.GaussianBlur(q,(0,0),2.5)*(Sc[i]>0); bl_=cv2.GaussianBlur(q,(0,0),24)*(Sc[i]>0); lp=cv2.GaussianBlur(t,(0,0),9); lo+=lp*bl_[...,None]; hi+=(t-lp)*b[...,None]; a1+=b; a2+=bl_
    o=lo/a2[...,None]+hi/a1[...,None]; seen=(mx>0)&(a2>1e-3); print(name,W,H,'from',len(keep),[k_[0] for k_ in keep[:4]],'moved',moved,'seen %.0f%%'%(100*seen.mean()),flush=True)
    cv2.imwrite('tex/'+name+'.png',np.clip(o,0,255).astype(np.uint8),[16,2]); cv2.imwrite('tex/'+name+'.m.png',np.where(seen,np.clip(cv2.GaussianBlur(mx,(0,0),6)*200,1,255),0).astype(np.uint8)); return 1
def go(n):
    try: paint(n)
    except Exception as e: print(n,'ERR',repr(e)[:200],flush=True)
if __name__=='__main__':
    from multiprocessing import Pool
    a=sys.argv[1:]; N=[n for n,p in P.items() if not p.get('flat') and not p.get('like') and not p.get('crop') and (not a or n in a or p['zone'] in a or any(x.endswith('*') and n.startswith(x[:-1]) for x in a))]; N.sort(key=lambda n:-P[n]['W']*P[n]['H']); t=time.time()
    with Pool(4) as o: list(o.imap_unordered(go,N,1))
    print('done',len(N),round(time.time()-t))
