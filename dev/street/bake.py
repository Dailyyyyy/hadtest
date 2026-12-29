# paints every surface from the frames that see it best: sharp, square-on, nothing in the way
import sys,os
from geo import *; from geom import P; import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from scipy.ndimage import gaussian_filter
os.makedirs('tex',exist_ok=True)
def tri(p):
    g=p['g']; n,m=g.shape[:2]; i=np.arange(n*m).reshape(n,m); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel(); return g.reshape(-1,3),np.r_[np.c_[a,b,c],np.c_[a,c,d]]
OCC=[k_ for k_ in P if k_ not in ('slats','shade','sheet','far','laneN','floor2')]
from geom import ra,ah,AC,AW,AL,HT,G,ad
def cut(k_,v,f):
    if k_=='oppB': f=np.empty((0,3),int); x=np.linspace(-9.1,-12.5,41); lo=[np.interp(-a,[9.1]+[-ra(t)[0] for t in np.linspace(0,1,60)]+[12.5],[2.3]+[ra(t)[1] for t in np.linspace(0,1,60)]+[2.3]) for a in x]
    elif k_=='archF': x=np.linspace(AL,AC+AW,61); lo=[ah(a) for a in x]
    else: return v,f
    dd=(lambda a:-8.37+(a+9.1)/-3.4*.17) if k_=='oppB' else ad
    v=np.r_[[(a,HT,dd(a)) for a in x],[(a,l,dd(a)) for a,l in zip(x,lo)]]; n=len(x); i=np.arange(n-1); return v,np.r_[np.c_[i,i+1,i+n+1],np.c_[i,i+n+1,i+n]]
# not modelled as surfaces, but they stand in front of things: the neighbour's hanging sign, the lantern on its bracket
BOX=[((-3.3,3.4,-6.4),(-2.85,4.15,-5.35)),((-7.0,3.1,-6.7),(-5.8,4.1,-5.9)),((-6.9,3.7,-6.5),(-6.1,4.3,-5.36))]
def scene(skip):
    V_=[];F=[];n=0
    for k_ in OCC:
        if k_ in skip: continue
        v,f=cut(k_,*tri(P[k_]))
        if k_=='bench': v=v.copy(); th=np.linspace(np.pi/2,-np.pi/2,40); v=np.r_[[[-6.8,.435,-3.5]],np.c_[-6.8-1.37*np.cos(th),np.full(40,.435),-3.5+1.37*np.sin(th)]]; f=np.c_[np.zeros(39,int),np.arange(1,40),np.arange(2,41)]
        if k_=='window': # the glass is open
            c=v[f].mean(1); f=f[~((c[:,2]<-2.8)&(c[:,2]>-4.5)&(c[:,1]>1.05)&(c[:,1]<2.8))]
        V_.append(v);F.append(f+n);n+=len(v)
    for lo,hi in BOX: m_=trimesh.creation.box(bounds=[lo,hi]); V_.append(m_.vertices);F.append(m_.faces+n);n+=len(m_.vertices)
    return RayMeshIntersector(trimesh.Trimesh(np.vstack(V_),np.vstack(F),process=False))
PARTS={'log':['log1','log2','log3','log4','log5'],'post':['postW','postS','postN','postT'],'bin':['bin','binR','binT'],'arch':['archF','soffit','jambR','jambL','pierR','pierL','mural','ledge'],'nook':['nook','window','pierR'],'wind':['window','inside','slats','shade','sheet','psalm'],'insi':['window','inside','slats'],'slat':['slats','shade','sheet','window','inside'],'shad':['slats','shade','sheet','window'],'shee':['slats','shade','sheet','window','inside'],'psal':['psalm','window'],'mura':['mural','ledge'],'benc':['bench','rim','base'],'rim':['rim','bench','base'],'base':['base','rim','bench'],'leaf':['leaf','front'],'fron':['front','leaf'],'stoo':['stool','stoolT'],'rock':['rock','rockT'],'floo':['floor','floor2','ledge','base','far','red'],'ledg':['ledge','mural','floor','jambR','jambL'],'pier':['pierR','pierL','archF','jambR','jambL','nook','soffit'],'jamb':['jambR','jambL','archF','pierR','pierL','soffit','ledge','mural'],'opp':['oppA','oppB','oppC','red','redS','redL','redR','seatA','seatB','seatAT','seatBT'],'red':['oppA','oppB','oppC','red','redS','redL','redR'],'seat':['seatA','seatB','seatAT','seatBT','red','redL','redR','floor'],'lane':['laneN','archF'],'far':['far','floor2','oppC','laneN'],'soff':['soffit','archF','mural','jambR','jambL']}
GAIN={}
def green(I):  # leaves and flowers in front of things
    h=cv2.cvtColor(I,cv2.COLOR_BGR2HSV); H,S_,V_=cv2.split(h); m=((H>32)&(H<92)&(S_>70))|(((H>150)|(H<4))&(S_>110)&(V_>60)); return cv2.dilate(m.astype(np.uint8),np.ones((5,5),np.uint8))
def bake(name,frames=None,leaves=False,ngrid=48,top=7,sharp=1.0,only=None,verbose=1):
    p=P[name]; W,H=p['W'],p['H']; nu=(130 if name.startswith('floor') else 90 if name in('mural','window','front') else ngrid) if p['g'].shape[1]<40 else p['g'].shape[1]-1; nv=max(6,int(nu*H/W)) if p['g'].shape[0]<40 else p['g'].shape[0]-1; nv=min(nv,130); f=p['f']
    uu=(np.arange(nu+1))/nu; vv=(np.arange(nv+1))/nv; X=np.array([[f(a,b) for a in uu] for b in vv],float)
    du=np.gradient(X,axis=1); dv=np.gradient(X,axis=0); N=np.cross(du,dv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; mpp=np.linalg.norm(du,axis=-1)*nu/W  # metres per texel
    key=next((k_ for k_ in PARTS if name.startswith(k_)),None); RI=scene([name]+(PARTS[key] if key else []))
    mode={}; out=[]
    fr=frames or [n for n in IM if n[0] in p['fr'] and (n[0] in 'pc' or int(n[1:])%2==0)]
    for n in fr:
        C=centre(n); D=C-X; L=np.linalg.norm(D,axis=-1); cs=(D*N).sum(-1)/L; 
        q,z=proj(n,X.reshape(-1,3)); I=img(n); h_,w_=I.shape[:2]; q=q.reshape(X.shape[:2]+(2,)); z=z.reshape(L.shape); ins=(z>.15)&(q[...,0]>4)&(q[...,1]>4)&(q[...,0]<w_-5)&(q[...,1]<h_-5)
        if ins.sum()<4: continue
        fo=cam(n)[2]; res=fo/L*np.abs(cs)*mpp; s=np.minimum(res,1.3)*np.abs(cs)**.3; s[~ins]=0
        if s.max()<.02: continue
        o=(X+N*np.sign(cs)[...,None]*.02).reshape(-1,3); T=C-o; tl=np.linalg.norm(T,axis=1); hitm=np.zeros(len(o),bool)
        idx=np.where(ins.ravel())[0]
        loc,ri,_=RI.intersects_location(o[idx],T[idx]/tl[idx,None],multiple_hits=False)
        if len(ri): dd=np.linalg.norm(loc-o[idx][ri],axis=1); hitm[idx[ri[dd<tl[idx][ri]-.05]]]=1
        vis=(~hitm).reshape(L.shape)&ins; s=s*vis
        mode.setdefault('s',[]).append(np.where(np.abs(cs)>.05,np.sign(cs),0)*s); out.append((n,s,q,vis))
    if not out: print(name,'NOTHING SEES IT'); return None
    if not p.get('two') or 1:  # one side only: the one most frames see
        sg=np.sign(np.sum(mode['s'])); out=[(n,np.where(m*sg>0,s,0),q,v) for (n,s,q,v),m in zip(out,mode['s'])]
    out.sort(key=lambda o:-o[1].sum())
    # keep the frames that add something
    keep=[];best=np.zeros_like(out[0][1])
    for r in range(24):
        gain=[np.maximum(s-best*(1.12 if keep else 1),0).sum() for _,s,_,_ in out]; j=int(np.argmax(gain))
        if gain[j]<best.sum()*.006+1e-6: break
        keep.append(out[j]); best=np.maximum(best,out[j][1])
    ys,xs=np.mgrid[0:H,0:W].astype('f'); gx=(xs+.5)/W*nu; gy=(ys+.5)/H*nv; up=lambda a:cv2.remap(a.astype('f'),gx,gy,cv2.INTER_LINEAR)
    L=[];Sc=[];
    for n,s,q,vis in keep:
        I=img(n); sc=res_=1; m=np.stack([up(q[...,0]),up(q[...,1])],-1)
        step=np.median(np.linalg.norm(np.diff(m[::max(1,H//40)],axis=1),axis=-1)); src=I
        if step>1.6: src=cv2.GaussianBlur(I,(0,0),step*.4)
        t=cv2.remap(src,m[...,0],m[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f'); g=up((s>0).astype('f'))>.98; w=up(s)*g
        if not leaves: gm=cv2.remap(green(I),m[...,0],m[...,1],cv2.INTER_LINEAR); w=w*(1-.97*(gm>0))
        L.append(t);Sc.append(w)
    Sc=np.array(Sc); 
    # even out the exposure: chain on overlaps
    gn=[np.ones(3)]; ref=L[0]*1; have=Sc[0]>.02
    for t,w in zip(L[1:],Sc[1:]):
        o=have&(w>.02); g=np.ones(3)
        if o.sum()>800: g=np.clip(np.median(ref[o][::7],0)/np.maximum(np.median(t[o][::7],0),4),.8,1.25)
        t*=g; n=(~have)&(w>.02); ref[n]=t[n]; have|=n
    # throw out what disagrees with the rest (passers-by, things in front)
    if len(L)>=4 and p.get('robust',1):
        st=[cv2.GaussianBlur(cv2.resize(t,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),2) for t in L]; ws=[cv2.resize(w,(W//4,H//4)) for w in Sc]; A=np.array(st); M=np.ma.array(A,mask=np.repeat((np.array(ws)<.02)[...,None],3,-1)); med=np.ma.median(M,axis=0).filled(0); cnt=(np.array(ws)>=.02).sum(0)
        for i in range(len(L)): e=np.abs(A[i]-med).max(-1); Sc[i]*=1-.9*cv2.resize(cv2.GaussianBlur(((e>38)&(cnt>=3)).astype('f'),(0,0),3),(W,H))
    B=np.array([gaussian_filter(w,min(W,H)*.012*sharp+4) for w in Sc])*(Sc>0); B=B**10/(B.max(0)**10+1e-12); B=np.where(Sc>0,B,0)
    lo=np.zeros((H,W,3),'f');hi=lo.copy(); sl=B.sum(0)+1e-9
    lab=B.argmax(0); 
    for i,t in enumerate(L):
        b=cv2.GaussianBlur((lab==i).astype('f'),(0,0),3)*(Sc[i]>0); lp=cv2.GaussianBlur(t,(0,0),6); bl=cv2.GaussianBlur((lab==i).astype('f'),(0,0),16)*(Sc[i]>0)
        lo+=lp*bl[...,None]; hi+=(t-lp)*b[...,None]
        L[i]=(b,bl)
    sb=sum(l[0] for l in L); sbl=sum(l[1] for l in L); o=lo/np.maximum(sbl,1e-6)[...,None]+hi/np.maximum(sb,1e-6)[...,None]
    seen=(Sc.max(0)>0)&(sbl>1e-3); 
    if verbose: print(name,W,H,'from',[k_[0] for k_ in keep],'seen %.0f%%'%(100*seen.mean()),flush=True)
    return np.clip(o,0,255).astype(np.uint8),seen
def save(name,r):
    if r is None: return
    cv2.imwrite('tex/'+name+'.png',r[0]); cv2.imwrite('tex/'+name+'.m.png',(r[1]*255).astype(np.uint8))
if __name__=='__main__':
    for n in sys.argv[1:]: save(n,bake(n,leaves=n in('floor','floor2','bench','rim','base','far','stoolT','rock','rockT','window','inside'),frames={'inside':['c018','c017','c016'],'far':['e034','e040','e046','e050'],'floor2':['e0%d'%i for i in range(18,64,3)],'window':['c018','c012','c026','p3','p4','b082','b070','c030']}.get(n)))
