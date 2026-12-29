# painted surfaces -> picture sheets and meshes for each stretch: pack.py outdir [zones]
import sys,os,json,glob,numpy as np,cv2; import model; from model import P
from concurrent.futures import ThreadPoolExecutor
out=sys.argv[1]; Zs=sys.argv[2:] or sorted({p['zone'] for p in P.values()}); os.makedirs(out,exist_ok=True); SZ=2048; PAD=4
SKY=(228,210,195) # the colour behind everything in the tour
def pic(n,p):
    p['name']=n
    if n[:2]=='bo' and p.get('crop'): a=crop(n,p); g=a.mean(-1,keepdims=True); return np.clip((g*.8+a*.2)*.8,0,255).astype(np.uint8)
    if p.get('crop'): return crop(n,p)
    if p.get('sky'): return sky(n,p)
    return plain(n,p)
def crop(n,p):  # a straightened piece of one frame
    f,q=p['crop']; I=cv2.imread('img/'+f+'.jpg'); s=I.shape[0]/1280; q=np.float32(q)*s; w=max(np.linalg.norm(q[1]-q[0]),np.linalg.norm(q[2]-q[3])); h=max(np.linalg.norm(q[3]-q[0]),np.linalg.norm(q[2]-q[1]))
    w,h=int(w),int(h); a=cv2.warpPerspective(I,cv2.getPerspectiveTransform(q,np.float32([[0,0],[w,0],[w,h],[0,h]])),(w,h),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    if p.get('ring'): a=np.hstack([a,a[:,::-1]]) # a round thing: half of it is seen, the other half is its mirror
    r=p.get('rep')
    if r: k=int(h/r); b=a[-k:]; a=np.vstack([b if j%2 else b[::-1] for j in range(int(np.ceil(r)))]) if 0 else a
    W,H=min(p['W'],int(a.shape[1]*1.3)),min(p['H'],int(a.shape[0]*1.3)); return cv2.resize(a,(max(16,W),max(16,H)),interpolation=cv2.INTER_AREA)
def sky(n,p):  # buildings against the open sky: one clean outline, the sky of the tour above it, and no gaps below it
    a=cv2.imread('tex/'+n+'.png'); m=cv2.imread('tex/'+n+'.m.png',0); H,W=m.shape; f=a.astype(int); hs=cv2.cvtColor(a,cv2.COLOR_BGR2HSV); k=((f[...,0]>=f[...,2]-6)&(f.max(-1)>150)&(hs[...,1]<95)&(m>0)).astype(np.uint8)
    k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); b=((m>0)&(k==0)).astype(np.uint8); b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((9,9),np.uint8)); w=max(2,W//400); B=b[:,:W//w*w].reshape(H,W//w,w).mean(-1)>.4; top=np.where(B.any(0),B.argmax(0),H).astype(float); no=~B.any(0)
    if no.all(): return np.full_like(a,SKY)
    x=np.arange(len(top)); top[no]=np.interp(x[no],x[~no],top[~no]); g=max(3,int(len(top)*.02))|1; top=np.array([np.median(top[max(0,q-g):q+g+1]) for q in x]); top=cv2.GaussianBlur(top[None].astype('f'),(0,0),1.2)[0]
    if p.get('top'): top=np.minimum(top,H*p['top'])
    line=np.interp(np.arange(W),(x+.5)*w,top); up=np.arange(H)[:,None]<line[None]; q=m.copy(); q[(k>0)&~up]=0; q[up]=255; c=fill(a,np.where(up,0,q).astype(np.uint8),p); s=cv2.GaussianBlur(up.astype('f'),(0,0),1.1)[...,None]; return (c*(1-s)+np.float32(SKY)*s).astype(np.uint8)
def plain(n,p):
    f='tex/'+n+'.png'
    if p.get('like'): f='tex/'+p['like']+'.png'
    if not os.path.exists(f): return None
    a=cv2.imread(f); m=cv2.imread(f[:-4]+'.m.png',0) if os.path.exists(f[:-4]+'.m.png') else None
    if m is not None and (m>0).any(): a=fill(a,m,p)
    return tone(a,n,p)
def quilt(a,m,B=150,rounds=500,bad=None):  # copies the best matching piece over each gap (from dev/street/finish.py)
    s=4; B=B//8*8; A=a.astype('f').copy(); m=m.copy(); H,W=m.shape; src=m.copy() if bad is None else m&~bad
    for r in range(rounds):
        if m.all(): break
        d=cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,3); ys,xs=np.where((~m)&(d<4))
        if not len(ys): break
        cnt=cv2.boxFilter(m.astype('f'),-1,(B,B))[ys,xs]; i=int(cnt.argmax()); y0,x0=int(np.clip(ys[i]-B//2,0,H-B)),int(np.clip(xs[i]-B//2,0,W-B)); P0=A[y0:y0+B,x0:x0+B]; M0=m[y0:y0+B,x0:x0+B]; b=B//s
        p=cv2.resize(P0,(b,b),interpolation=cv2.INTER_AREA); w=cv2.resize(M0.astype('f'),(b,b),interpolation=cv2.INTER_AREA)
        if r%12==0: As=cv2.resize(A,(W//s,H//s),interpolation=cv2.INTER_AREA); ms=cv2.resize(src.astype('f'),(W//s,H//s),interpolation=cv2.INTER_AREA); ok=cv2.boxFilter(ms,-1,(b,b),anchor=(0,0),borderType=cv2.BORDER_CONSTANT)[:As.shape[0]-b+1,:As.shape[1]-b+1]>.985
        if not ok.any(): return quilt(A,m,B//2,rounds,bad) if B>50 else A
        sc=(cv2.filter2D(As*As,-1,np.float32(w),anchor=(0,0),borderType=cv2.BORDER_CONSTANT)-2*np.stack([cv2.filter2D(As[...,c],-1,p[...,c]*w,anchor=(0,0),borderType=cv2.BORDER_CONSTANT) for c in range(3)],-1)).sum(-1)[:ok.shape[0],:ok.shape[1]]; sc=np.where(ok,sc,1e18); j=int(sc.argmin()); sy,sx=np.unravel_index(j,sc.shape); sy=min(sy,(H-B)//s); sx=min(sx,(W-B)//s); T=A[sy*s:sy*s+B,sx*s:sx*s+B].copy()
        if M0.sum()>50: T+=np.clip(np.median(P0[M0],0)-np.median(T[M0],0),-25,25)
        k=np.clip(cv2.distanceTransform(np.pad(M0.astype(np.uint8),1,mode='edge'),cv2.DIST_L2,5)[1:-1,1:-1]/16,0,1)[...,None]; A[y0:y0+B,x0:x0+B]=P0*k+T*(1-k); m[y0:y0+B,x0:x0+B]=True
    return A
TONE={'eg':[(-14,(1.45,1.12,.86)),(-5,(1.4,1.1,.88)),(-3,(1.1,1.02,.97)),(0,(1,1,1))]}
def tone(a,n,p):
    if n in('eg','gg','lg2'): # one light for the whole floor
        ref={'eg':(118,140,152),'gg':(98,122,140),'lg2':None}[n]; ref=np.median(cv2.imread('tex/lg1.png').reshape(-1,3)[::97],0)*1.02 if ref is None else np.array(ref); V=p['V']; X=lerp(V[:,0].min(),V[:,0].max(),(np.arange(a.shape[1])+.5)/a.shape[1]); w=np.clip((-3.5-X)/2,0,1) if n=='eg' else np.ones(len(X))*(.8 if n=='lg2' else 1)
        s=cv2.resize(a,None,fx=1/16,fy=1/16,interpolation=cv2.INTER_AREA).astype('f'); lo=cv2.resize(cv2.GaussianBlur(s,(0,0),7),(a.shape[1],a.shape[0]))+8; w=w[None,:,None]; return np.clip(a*(1-w)+a*(ref/lo)*w,0,255).astype(np.uint8)
    if n not in TONE: return a
    X=p['V'][:,0]; x0,x1=X.min(),X.max(); xs=lerp(x0,x1,(np.arange(a.shape[1])+.5)/a.shape[1]); q=TONE[n]; g=np.stack([np.interp(xs,[t[0] for t in q],[t[1][c] for t in q]) for c in range(3)],-1); return np.clip(a*g[None],0,255).astype(np.uint8)
def prep(n,p,a,m):  # what was seen, but is not the surface itself
    V=p['V']; H,W=m.shape; h=lerp(V[:,1].max(),V[:,1].min(),(np.arange(H)+.5)/H)[:,None]; f=a.astype(int); v=f.max(-1); m=m.copy()
    if n[:2]=='fr' and n!='fr': bad=((f[...,0]>f[...,2]-4)|(v<100)|((f[...,1]>f[...,2])&(v<170)))&(h>5.3); m[cv2.dilate(bad.astype(np.uint8),np.ones((15,15)))>0]=0
    if n=='lg2': d=lerp(V[:,2].max(),V[:,2].min(),(np.arange(H)+.5)/H)[:,None]; m[np.broadcast_to(d>-4.1,m.shape)]=0
    if n in('gc1','gc2'): m[cv2.dilate((cv2.morphologyEx((v<60).astype(np.uint8),cv2.MORPH_OPEN,np.ones((11,11)))),np.ones((21,21)))>0]=0
    if p.get('floor'): m[(m<56)|(v>247)]=0
    elif not p.get('sky'): m[m<14]=0
    return m
from model import lerp,BAYS
def over_arches(a,m,p,n):  # the wall over the arches was hardly filmed: dressed stone from the building at the end of the street, in the colour of the piers
    V=p['V']; H,W=m.shape; b=[z for z in BAYS if z[0]==n[2:]][0]; pts,L=p['wall']; X=np.interp((np.arange(W)+.5)/W*L[-1],L,pts[:,0])[None]; h=lerp(V[:,1].max(),V[:,1].min(),(np.arange(H)+.5)/H)[:,None]; ppm=H/(V[:,1].max()-V[:,1].min())
    f=cv2.imread('tex/fx.png'); q=P['fx']; Vf=q['V']; fp=f.shape[0]/(Vf[:,1].max()-Vf[:,1].min()); y=lambda z:int((Vf[:,1].max()-z)*fp); t=f[y(4.05):y(2.62),int(.7*fp):int(3.5*fp)]; t=cv2.resize(t,None,fx=ppm/fp,fy=ppm/fp,interpolation=cv2.INTER_AREA); t=np.vstack([t,t[::-1]]); t=np.hstack([t,t[:,::-1]]); t=np.tile(t,(H//t.shape[0]+2,W//t.shape[1]+2,1))[:H,:W].astype('f')
    pier=((X<b[1]-.1)|(X>b[2]+.1))&(h<3.6)&(h>.3)&(m>40); c=np.median(a[pier],0) if pier.sum()>500 else np.array([130,160,178]); t*=c/np.median(t.reshape(-1,3),0)
    ins=(X>b[1]-.05)&(X<b[2]+.05); top=np.where(ins,b[5]+b[6]*np.sqrt(np.clip(1-((X-(b[1]+b[2])/2)/((b[2]-b[1])/2))**2,0,1))+.34,3.9); k=((h>top)|((m<20)&~ins)).astype('f'); k=cv2.GaussianBlur(k,(0,0),5)[...,None]; return np.clip(a*(1-k)+t*k,0,255).astype(np.uint8)
def fill(a,m,p):
    n=p['name']
    if n[:2]=='fr' and n[2:] in 'ABCDEFGH': return over_arches(a,m,p,n)
    n=p['name']; m=prep(n,p,a,m); gap=(m==0).mean(); H,W=m.shape
    if gap<.004: return cv2.inpaint(a,(m==0).astype(np.uint8),4,cv2.INPAINT_TELEA) if gap>0 else a
    if gap>.985: return a
    stone=p.get('floor') or p['zone'] not in 'et' and n not in('oT','oS','oe')
    if stone and min(H,W)>=150:
        c='tex/'+n+'.q.png'; key=os.path.getmtime('tex/'+n+'.png')
        if os.path.exists(c) and os.path.getmtime(c)>max(key,os.path.getmtime('model.py') if n[:2] in('fr','lg','gc') else 0) and cv2.imread(c).shape==a.shape and not p.get('sky'): return cv2.imread(c)
        k=cv2.erode((m>0).astype(np.uint8),np.ones((5,5),np.uint8))>0; bad=None
        if p.get('floor'): v=cv2.GaussianBlur(a,(0,0),3).max(-1); bad=cv2.dilate(((v<np.median(v[k])*.62)|(v>240)).astype(np.uint8),np.ones((9,9)))>0
        elif not p.get('sky'): v=cv2.GaussianBlur(a,(0,0),5).max(-1); bad=cv2.dilate((v<np.median(v[k])*.5).astype(np.uint8),np.ones((9,9)))>0
        if n=='ln1': bad[:int(H*.12)]=1; bad[int(H*.55):]=1; bad[:,int(W*.78):]=1
        q=.5 if max(H,W)>1400 else 1; s=lambda z,i=cv2.INTER_AREA:cv2.resize(z,None,fx=q,fy=q,interpolation=i) if q<1 else z
        B=min(144 if p.get('floor') else 112,int(min(H,W)*q*.6)); o=quilt(s(a),s(k.astype(np.uint8),cv2.INTER_NEAREST)>0,B,700,None if bad is None else s(bad.astype(np.uint8),cv2.INTER_NEAREST)>0); o=cv2.resize(o,(W,H),interpolation=cv2.INTER_CUBIC) if q<1 else o
        t=np.clip(cv2.distanceTransform(k.astype(np.uint8),cv2.DIST_L2,5)/10,0,1)[...,None]; o=np.clip(a*t+o*(1-t),0,255).astype(np.uint8)
        if not p.get('sky'): cv2.imwrite(c,o)
        return o
    k=cv2.erode((m>0).astype(np.uint8),np.ones((5,5),np.uint8)); w=k.astype('f'); b=a.astype('f')*w[...,None]; g=None  # smooth walls: the colour runs on
    sm=lambda z,s_:cv2.resize(cv2.GaussianBlur(cv2.resize(z,(max(8,W//8),max(8,H//8)),interpolation=cv2.INTER_AREA),(0,0),s_),(W,H))
    G=[(sm(b,s_),sm(w,s_),e) for s_,e in ((90,1e-5),(40,1e-3),(15,.03),(4,1))]; g=sum(x*e for x,_,e in G)/(sum(y*e for _,y,e in G)[...,None]+1e-9)
    t=cv2.GaussianBlur(np.clip(cv2.distanceTransform(k,cv2.DIST_L2,5)/14,0,1),(0,0),2)[...,None]; return np.clip(a*t+(g+np.random.default_rng(1).normal(0,2.2,(H,W,1)))*(1-t),0,255).astype(np.uint8)
def fill_old(a,m,p):  # what no frame saw: mirrored from what was seen on the same surface, and the seam softened
    H,W=m.shape; hole=(m==0); q=cv2.erode((m>0).astype(np.uint8),np.ones((5,5),np.uint8)); hole=q==0
    if hole.mean()<.015 and min(H,W)<900: return cv2.inpaint(a,hole.astype(np.uint8),4,cv2.INPAINT_TELEA)
    o=a.copy(); ys,xs=np.where(~hole)
    if len(xs)<50: return a
    # the best patch of what was seen is repeated: rows keep their height on walls
    k=max(1,min(H,W)//64); s=cv2.resize(q,(max(1,W//k),max(1,H//k)),interpolation=cv2.INTER_AREA)
    dt,lab=cv2.distanceTransformWithLabels(hole.astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); yy,xx=np.mgrid[0:H,0:W]; L=np.zeros(lab.max()+1,int); z=~hole; L[lab[z]]=np.flatnonzero(z); ny,nx=np.divmod(L[lab],W)
    my,mx=2*ny-yy,2*nx-xx  # mirrored over the nearest seen point
    for it in range(12):
        bad=(my<0)|(my>=H)|(mx<0)|(mx>=W); my=np.where(my<0,-my,np.where(my>=H,2*H-2-my,my)).clip(0,H-1); mx=np.where(mx<0,-mx,np.where(mx>=W,2*W-2-mx,mx)).clip(0,W-1); b=hole[my,mx]
        if not b.any(): break
        cy,cx=ny[my,mx],nx[my,mx]; my=np.where(b,2*cy-my,my);mx=np.where(b,2*cx-mx,mx); my=np.clip(my,0,H-1);mx=np.clip(mx,0,W-1)
    b=hole[my,mx]; my=np.where(b,ny,my);mx=np.where(b,nx,mx); r=a[my,mx]; base=cv2.resize(np.where((~hole)[...,None],a,0).astype('f'),(max(1,W//32),max(1,H//32)),interpolation=cv2.INTER_AREA); w=cv2.resize((~hole).astype('f'),(max(1,W//32),max(1,H//32)),interpolation=cv2.INTER_AREA)
    for s_ in (2,6,20,60): 
        g=cv2.GaussianBlur(base,(0,0),s_)/(cv2.GaussianBlur(w,(0,0),s_)[...,None]+1e-6) if s_==2 else np.where((cv2.GaussianBlur(w,(0,0),s_/3)>.02)[...,None],g,cv2.GaussianBlur(base,(0,0),s_)/(cv2.GaussianBlur(w,(0,0),s_)[...,None]+1e-6))
    f=np.clip(dt/12,0,1)[...,None]; o=np.where(hole[...,None],r,a).astype('f'); bl=cv2.GaussianBlur(o,(0,0),3); e=(hole&(dt<5))[...,None]; o=np.where(e,bl,o); return np.clip(o,0,255).astype(np.uint8)
def shelf(items):  # simple rows, tallest first
    items=sorted(items,key=lambda i:-i[2]); S=[]
    for n,w,h in items:
        done=False
        for si,s in enumerate(S):
            for r in s['r']:
                if r[1]+w<=SZ and h<=r[2]: r3=(si,r[1],r[0]); r[1]+=w; done=True; break
            if done: break
            if s['y']+h<=SZ: s['r'].append([s['y'],w,h]); r3=(si,0,s['y']); s['y']+=h; done=True; break
        if not done: S.append(dict(r=[[0,w,h]],y=h)); r3=(len(S)-1,0,0)
        yield n,r3
def flat(z):
    m=dict(p=[],c=[],i=[],n=0)
    for n,p in P.items():
        if p['zone']!=z or not p.get('flat') or p.get('occ') or (p.get('rail') and not p.get('draw')) or n[0]=='_': continue
        V=p['V'][p['F']].reshape(-1,3); N=np.cross(V[1::3]-V[::3],V[2::3]-V[::3]); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; k=.8+.2*np.abs(N@[.5,.75,.43]); c=np.clip(np.array(p['flat'])*k[:,None],0,255); m['p'].append(V); m['c'].append(np.repeat(c,3,0)); m['i'].append(np.arange(len(V))+m['n']); m['n']+=len(V)
    return m
RAILS=json.load(open('rails.json')) if os.path.exists('rails.json') else {}
def rails(z):  # each: points x,h,d at the foot, height; the bars are in a picture with holes that repeats
    p=[];u=[];i=[];n=0
    for q,hh in RAILS.get(z,[]):
        q=np.array(q,float); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
        for a,b,s,t in zip(q[:-1],q[1:],L[:-1],L[1:]): p+=[a,b,b+[0,hh,0],a+[0,hh,0]]; u+=[(s/1.4,0),(t/1.4,0),(t/1.4,1),(s/1.4,1)]; i+=[n,n+1,n+2,n,n+2,n+3]; n+=4
    return dict(t='rail.png',a=1,p=np.round(np.array(p)*1000).astype(int).ravel().tolist(),u=np.round(np.array(u)*8192).astype(int).ravel().tolist(),i=i) if p else None
def gen():
    r=np.random.default_rng(3); g=lambda s:cv2.GaussianBlur(r.normal(0,1,(1024,1024)).astype('f'),(0,0),s)/np.std(cv2.GaussianBlur(r.normal(0,1,(1024,1024)).astype('f'),(0,0),s))
    t=94+g(1)*3+g(14)*4+g(70)*5
    for k in range(0,1024,64): t[k:k+3]-=17; t[k+3:k+5]+=5   # boards of the concrete formwork, along the arc
    cv2.imwrite('tex/_vault.png',np.clip(t[...,None]*np.float32([.955,1,1.03]),0,255).astype(np.uint8))
    t=116+g(1)*3+g(10)*4+g(60)*6; t[:,:14]-=14; t[:,-14:]-=14; cv2.imwrite('tex/_beam.png',np.clip(t[...,None]*np.float32([.93,1,1.05]),0,255).astype(np.uint8))
    H,W=352,448; a=np.zeros((H,W,4),np.uint8); a[...,:3]=(70,72,66); m=np.zeros((H,W),'f')  # 1.4 m of railing, 1.1 m high
    for k in range(12): x=(k+.5)*W/12; m[14:H-22,int(x-3):int(x+3)]=1
    m[:14]=1; m[34:42]=1; m[H-30:H-20]=1; m[:,:9]=1; m[:,-1:]=1; a[...,3]=m*255; sh=np.ones((H,W),'f'); sh[:5]=1.35; sh[5:14]=.9; a[...,:3]=np.clip(a[...,:3]*sh[...,None],0,255); cv2.imwrite(out+'/rail.png',a)
SPR={'date':('j182',(272,8,484,300)),'fan':('e088',(258,28,376,185)),'fan2':('j188',(415,42,528,205)),'leaf':('e046',(95,30,392,430))}
TREES={'l2':[('date',-46.6,9.6,-10.6,7.4),('date',-53.2,11.2,-11.0,7.4)],'o2':[('fan',-61.2,10.9,1.0,3.6),('fan2',-72.5,17.4,11,4.4),('fan',-47.95,3.6,13.4,3.0),('fan2',-49.95,3.7,13.9,3.0)],'l1':[('leaf',-31.3,9.5,-12.6,9.5),('leaf',-38.5,8.2,-14.5,8)],'s1':[('date',18.3,8.0,-9.42,6.6)]}
def sprites():
    A=np.zeros((512,2048,4),np.uint8); at={}; x=0
    for n,(f,(x0,y0,x1,y1)) in SPR.items():
        I=cv2.imread('img/'+f+'.jpg'); s=I.shape[0]/1280; a=I[int(y0*s):int(y1*s),int(x0*s):int(x1*s)].astype('f'); 
        L=0; g=a[...,1]-a[...,0]; al=np.clip((172-a[...,0])/34,0,1)   # the sky is bright, above all in blue
        if n=='leaf': a=np.vstack([a[::-1][-int(len(a)*.55):],a]); al=np.vstack([al[::-1][-int(len(al)*.55):],al])
        if n=='leaf': c0=int(a.shape[1]*.30); a=np.hstack([a[:,:c0:-1],a[:,c0:]]); al=np.hstack([al[:,:c0:-1],al[:,c0:]])
        if n=='date': u=int(len(a)*.66); a,al=a[:u],al[:u]; X=np.arange(a.shape[1])/a.shape[1]; al[:,X<.17]*=0; Y=np.arange(a.shape[0])/a.shape[0]; al*=~((Y[:,None]>.6)&(abs(X-.5)>.08)[None])
        if n[:3]=='fan': _,lb,st,_=cv2.connectedComponentsWithStats((al>.3).astype(np.uint8)); al=al*(cv2.dilate((lb==1+st[1:,4].argmax()).astype(np.uint8),np.ones((5,5)))>0)
        h,w=al.shape; yy,xx=np.mgrid[0:h,0:w]
        if n=='leaf': e=((xx/w-.5)/.5)**2+((yy/h-.5)/.5)**2+.12*np.sin(xx/17.)+.1*np.sin(yy/13.+xx/29.); al*=np.clip((1-e)*6,0,1)
        else: al*=np.clip(np.minimum(np.minimum(xx,w-1-xx),np.minimum(yy+6,h-1-yy))/6,0,1)
        k=al>.93; q=k.astype('f'); c=cv2.GaussianBlur(a*q[...,None],(0,0),4)/(cv2.GaussianBlur(q,(0,0),4)[...,None]+1e-3); al=np.where(cv2.GaussianBlur(q,(0,0),4)<.03,0,al); a=np.where(k[...,None],a,c)   # no light rim
        z=min(500/h,500/w); h2,w2=int(h*z),int(w*z); A[6:6+h2,x+6:x+6+w2,:3]=np.clip(cv2.resize(a,(w2,h2)),0,255); A[6:6+h2,x+6:x+6+w2,3]=np.clip(cv2.resize(al,(w2,h2)),0,1)*255; at[n]=(x+6,6,w2,h2); x+=512
    A[...,0]=np.minimum(A[...,0],(A[...,1]*.92).astype(np.uint8)); cv2.imwrite(out+'/props.png',A); return at
def boards(z):
    if z not in TREES: return None
    at=json.load(open('spr.json')); return dict(t='props.png',b=[dict(x=x,h=h,d=d,w=w,k=round(at[n][3]/at[n][2],3),u=[at[n][0]/2048,1-(at[n][1]+at[n][3])/512,(at[n][0]+at[n][2])/2048,1-at[n][1]/512]) for n,x,h,d,w in TREES[z]])
def zone(z):
    N=[n for n,p in P.items() if p['zone']==z and not p.get('ghost') and not p.get('flat') and not p.get('occ') and n[0]!='_']; pics={}; key={}
    for n in N: q=P[n].get('like'); key[n]=q if q and (q[0]=='_' or q in N) else n
    src=sorted(set(key.values()))
    with ThreadPoolExecutor(3) as o:
        for n,a in zip(src,o.map(lambda n:pic(n,P.get(n,{})) if P.get(n,{}).get('crop') or os.path.exists('tex/'+(P.get(n,{}).get('like') or n)+'.png') else None,src)):
            if a is None: print('   no picture:',n); continue
            s=min(1,(SZ-2*PAD)/max(a.shape[:2]))*P.get(n,{}).get('scale',1); a=cv2.resize(a,(max(8,round(a.shape[1]*s)),max(8,round(a.shape[0]*s))),interpolation=cv2.INTER_AREA) if s<1 else a; pics[n]=a
    items=[(n,a.shape[1]+2*PAD,a.shape[0]+2*PAD) for n,a in pics.items()]; at=dict(shelf(items)); ns=max([v[0] for v in at.values()],default=-1)+1; SH=[np.zeros((SZ,SZ,3),np.uint8)+110 for _ in range(ns)]; M=[dict(p=[],u=[],i=[],n=0) for _ in range(ns)]
    for n,(s,x,y) in at.items(): a=cv2.copyMakeBorder(pics[n],PAD,PAD,PAD,PAD,cv2.BORDER_REPLICATE); h,w=a.shape[:2]; SH[s][y:y+h,x:x+w]=a
    for n in N:
        if key[n] not in at: continue
        s,x,y=at[key[n]]; h,w=(q+2*PAD for q in pics[key[n]].shape[:2]); p=P[n]; m=M[s]; V=p['V']; T=p['T']; m['p'].append(V); m['u'].append(np.c_[(x+PAD+T[:,0]*(w-2*PAD-1)+.5)/SZ,1-(y+PAD+T[:,1]*(h-2*PAD-1)+.5)/SZ]); m['i'].append(p['F']+m['n']); m['n']+=len(V)
    J=[]
    for s in range(ns):
        used=max(y+pics[n].shape[0]+2*PAD for n,(q,x,y) in at.items() if q==s); H=SZ if used>SZ//2 else SZ//2 if used>SZ//4 else SZ//4; cv2.imwrite(f'{out}/{z}{s}.jpg',SH[s][:H],[1,int(os.environ.get('JQ','80')),cv2.IMWRITE_JPEG_PROGRESSIVE,1]); m=M[s]; u=np.vstack(m['u']); u[:,1]=1-(1-u[:,1])*SZ/H; J.append(dict(t=f'{z}{s}.jpg',p=np.round(np.vstack(m['p'])*1000).astype(int).ravel().tolist(),u=np.round(u*8192).astype(int).ravel().tolist(),i=np.vstack(m['i']).ravel().tolist()))
    f=flat(z)
    if f['n']: J.append(dict(p=np.round(np.vstack(f['p'])*1000).astype(int).ravel().tolist(),c=np.round(np.vstack(f['c'])).astype(int).ravel().tolist(),i=np.concatenate(f['i']).tolist()))
    r=rails(z); J+=[r] if r else []; r=boards(z); J+=[r] if r else []
    json.dump(dict(m=J),open(f'{out}/{z}.json','w'),separators=(',',':')); print(z,len(pics),'surfaces',ns,'sheets',sum(os.path.getsize(f'{out}/{z}{s}.jpg') for s in range(ns))//1024,'KB +',os.path.getsize(f'{out}/{z}.json')//1024,'KB',flush=True)
if __name__=='__main__':
    if '--gen' in sys.argv: gen(); json.dump(sprites(),open('spr.json','w')); sys.exit()
    for z in Zs: zone(z)
