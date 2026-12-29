# fills what no frame saw with the same stone, cuts the openings, and packs everything for the tour
import cv2,numpy as np,json,sys,os
from geom import *
from geo import img,hit,centre,proj
OUT=os.environ.get('OUT','/home/user/hadtest/web/street/'); os.makedirs(OUT,exist_ok=True)
def rd(n):
    a=cv2.imread('tex/'+n+'.png'); m=cv2.imread('tex/'+n+'.m.png',0)>0; return a,cv2.erode(m.astype(np.uint8),np.ones((5,5)))>0
def tilefill(a,m,box,feather=14,gain=True):  # box x0,y0,x1,y1 as fractions: a clean piece, repeated mirrored
    H,W=m.shape; x0,y0,x1,y1=[int(round(v)) for v in (box[0]*W,box[1]*H,box[2]*W,box[3]*H)]; t=a[y0:y1,x0:x1].astype('f'); h,w=t.shape[:2]
    lp=cv2.GaussianBlur(t,(0,0),min(h,w)/4,borderType=cv2.BORDER_REFLECT); t=t-lp+t.mean((0,1)); 
    ix=np.abs((np.arange(W)-x0)%(2*w)); ix=np.where(ix>=w,2*w-1-ix,ix); iy=np.abs((np.arange(H)-y0)%(2*h)); iy=np.where(iy>=h,2*h-1-iy,iy); T=t[iy][:,ix]
    k=np.clip(cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/feather,0,1)[...,None]; return a*k+T*(1-k)
def quilt(a,m,B=150,rounds=400,bad=None):  # copies the best matching nearby piece over each gap
    s=4; B=B//8*8; A=a.astype('f').copy(); m=m.copy(); H,W=m.shape; src=m.copy() if bad is None else m&~bad
    for r in range(rounds):
        if m.all(): break
        d=cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,3); ys,xs=np.where((~m)&(d<4)); 
        if not len(ys): break
        # the gap pixel with the most known pixels round it
        cnt=cv2.boxFilter(m.astype('f'),-1,(B,B))[ys,xs]; i=int(cnt.argmax()); y0,x0=int(np.clip(ys[i]-B//2,0,H-B)),int(np.clip(xs[i]-B//2,0,W-B))
        P0=A[y0:y0+B,x0:x0+B]; M0=m[y0:y0+B,x0:x0+B]; best=(1e18,0,0); p=cv2.resize(P0,(B//s,B//s),interpolation=cv2.INTER_AREA); w=cv2.resize(M0.astype('f'),(B//s,B//s),interpolation=cv2.INTER_AREA)
        As=cv2.resize(A,(W//s,H//s),interpolation=cv2.INTER_AREA); ms=cv2.resize(src.astype('f'),(W//s,H//s),interpolation=cv2.INTER_AREA); b=B//s
        w3=np.repeat(w[...,None],3,2); sc=(cv2.filter2D(As*As,-1,w3[...,0],anchor=(0,0),borderType=cv2.BORDER_CONSTANT)-2*np.stack([cv2.filter2D(As[...,c],-1,(p*w3)[...,c],anchor=(0,0),borderType=cv2.BORDER_CONSTANT) for c in range(3)],-1)).sum(-1)[:As.shape[0]-b+1,:As.shape[1]-b+1]; sc=sc-min(0,float(np.nanmin(sc))); ok=cv2.boxFilter(ms,-1,(b,b),anchor=(0,0),borderType=cv2.BORDER_CONSTANT)[:sc.shape[0],:sc.shape[1]]>.995; sc=np.where(ok,sc,1e18); j=int(sc.argmin()); 
        if sc.flat[j]>=1e18: print('quilt: no source',B); return quilt(A,m,B//2,rounds,bad) if B>60 else (A)
        sy,sx=np.unravel_index(j,sc.shape); sy=min(sy,(H-B)//s); sx=min(sx,(W-B)//s); T=A[sy*s:sy*s+B,sx*s:sx*s+B].copy(); 
        if M0.sum()>50: T+= (np.median(P0[M0],0)-np.median(T[M0],0))
        k=np.clip(cv2.distanceTransform(np.pad(M0.astype(np.uint8),1,mode='edge'),cv2.DIST_L2,5)[1:-1,1:-1]/16,0,1)[...,None]; A[y0:y0+B,x0:x0+B]=P0*k+T*(1-k); m[y0:y0+B,x0:x0+B]=True
    return A
def mir(n,u0,u1,v0,v1,W,H):  # the seen side, folded round to the back
    a,_=rd(n); h,w=a.shape[:2]; c=a[int(v0*h):int(v1*h)]; ix=lambda u:int(u*w)
    if u0<0: c=np.hstack([c[:,ix(1+u0):],c[:,:ix(u1)]])
    else: c=c[:,ix(u0):ix(u1)]
    c=np.hstack([c,c[:,::-1]]); return cv2.resize(c,(W,H),interpolation=cv2.INTER_AREA)
big={}; small={}
def quadcrop(n,q,W,H):  # a piece of a photo, straightened; q in thousandths of the picture height
    I=img(n); q=np.float32(q)*I.shape[0]/1000; return cv2.warpPerspective(I,cv2.getPerspectiveTransform(q,np.float32([(0,0),(W,0),(W,H),(0,H)])),(W,H),flags=cv2.INTER_AREA if 0 else cv2.INTER_LINEAR)
def wrap(name,t,W,H,cam_=(-9.2,1.6,-4.0)):  # the seen half faces the visitor, its mirror image goes round the back
    f=P[name]['f']; c=np.mean([f(i/24,.5) for i in range(24)],0); d=np.array(cam_)-c; d[1]=0; d/=np.linalg.norm(d); s_=[np.dot(np.array(f(i/96,.5))-c,d) for i in range(96)]; uf=int(np.argmax(s_))/96; right=np.array([-d[2],0,d[0]])*1.0
    # viewer looks along -d; in plan (x,d) the right-hand side is:
    r=np.array([d[2],0,-d[0]]); sg=np.dot(np.array(f((uf+.1)%1,.5))-np.array(f((uf-.1)%1,.5)),r); 
    t=cv2.resize(t,(W//2,H),interpolation=cv2.INTER_AREA); t=t if sg>0 else t[:,::-1]; o=np.hstack([t,t[:,::-1]]); return np.roll(o,int(round((uf-.25)*W)),1)

Tn=lambda a:np.clip(a,0,255).astype(np.uint8)
a,m=rd('front'); m[:int(.52*m.shape[0]),:int(.13*m.shape[1])]=0; m[int(.28*m.shape[0]):int(.445*m.shape[0]),:int(.42*m.shape[1])]=0; m[:int(.40*m.shape[0]),int(.42*m.shape[1]):]=0; m[:int(.31*m.shape[0])]=0; a=tilefill(a,m,(.13,.47,.50,.76)); big['front']=(a,.76)
a,m=rd('window'); a=tilefill(a,m,(.44,.858,.86,.90)); big['window']=(a,.72)
a,m=rd('mural'); y=int(.505*a.shape[0]); mm=m.copy(); H,W=m.shape
hole=np.zeros_like(m); hole[int(.60*H):int(.98*H),int(.517*W):int(.66*W)]=1; hole[int(.72*H):int(.98*H),int(.48*W):int(.66*W)]=1; hole[int(.52*H):,int(.885*W):int(.94*W)]=1; m[:int(.5*H)]=cv2.erode(m[:int(.5*H)].astype(np.uint8),np.ones((41,41)))>0; mm=m.copy(); mm&=~hole; mm[int(.90*H):]=0
lo=tilefill(a,mm,(.67,.56,.86,.88)); m[:int(.5*H)]=cv2.erode(m[:int(.5*H)].astype(np.uint8),np.ones((3,71)))>0; up=cv2.resize(cv2.GaussianBlur(cv2.inpaint(cv2.resize(a,(W//6,H//6),interpolation=cv2.INTER_AREA),cv2.dilate((cv2.resize(m.astype(np.uint8),(W//6,H//6))==0).astype(np.uint8),np.ones((3,3))),8,cv2.INPAINT_TELEA),(0,0),3),(W,H),interpolation=cv2.INTER_CUBIC).astype('f'); kk=np.clip(cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/12,0,1)[...,None]; up=a*kk+up*(1-kk); 
o=lo.copy(); o[:int(.5*H)]=up[:int(.5*H)]; big['mural']=(o,.8)
a,m=rd('archF'); H,W=m.shape; m[int(.79*H):]=0; w_=rd('window')[0]; T=w_[int(.02*3523):int(.11*3523),int(.66*1655):int(.97*1655)]; T=cv2.resize(T,None,fx=.62,fy=.62,interpolation=cv2.INTER_AREA); L_=quadcrop('b110',[(330,385),(402,392),(402,455),(345,455)],150,150)
def tl(t): t=np.hstack([t,t[:,::-1]]); t=np.vstack([t,t[::-1]]); return np.tile(t,(H//t.shape[0]+1,W//t.shape[1]+1,1))[:H,:W].astype('f')
F_=tl(T); F_[int(.55*H):]=tl(L_)[int(.55*H):]; k=np.clip(cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/25,0,1)[...,None]; a=a*k+F_*(1-k); big['archF']=(a,.7)
a,m=rd('floor'); m&=~cv2.dilate((a.max(-1)<26).astype(np.uint8),np.ones((9,9)))>0 if 0 else m; H,W=m.shape
bk=np.zeros_like(m); 
for y in range(int(.83*H),H): bk[y,int(W*(.665+ (y/H-.83)*0)):]=a[y,int(W*.665):].max(-1)<60
m&=~(cv2.dilate(bk.astype(np.uint8),np.ones((25,25)))>0); m[:int(.36*H),int(.63*W):]=1; m[int(.27*H):int(.42*H),:int(.215*W)]=0; m[int(.47*H):int(.60*H),int(.185*W):int(.33*W)]=0; m[int(.50*H):int(.64*H),int(.18*W):int(.28*W)]=0; m[:int(.13*H),:int(.63*W)]=0; m[:int(.24*H),int(.29*W):int(.38*W)]=0; m[int(.27*H):int(.505*H),int(.63*W):]=1
a[int(.27*H):int(.505*H),int(.63*W):]=np.where(rd('floor')[1][int(.27*H):int(.505*H),int(.63*W):][...,None],a[int(.27*H):int(.505*H),int(.63*W):],150)
f=.6; a2=cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_AREA); m2=cv2.resize(m.astype(np.uint8),(a2.shape[1],a2.shape[0]),interpolation=cv2.INTER_NEAREST)>0; dk=cv2.dilate((cv2.GaussianBlur(a2,(0,0),5).max(-1)<95).astype(np.uint8),np.ones((31,31)))>0; q=quilt(a2,m2,140,bad=dk|(np.arange(a2.shape[0])[:,None]<.15*a2.shape[0])|(np.arange(a2.shape[0])[:,None]<.55*a2.shape[0])&(np.arange(a2.shape[1])[None]>.5*a2.shape[1])); q=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC); k=np.clip(cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/10,0,1)[...,None]; big['floor']=(a*k+q*(1-k),.8)
a,m=rd('floor2'); H,W=m.shape; m[:int(.10*H)]=1; m[:int(.30*H),int(.80*W):]&=~(cv2.dilate((a[:int(.30*H),int(.80*W):].max(-1)<80).astype(np.uint8),np.ones((45,45)))>0); a2=cv2.resize(a,None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA); m2=cv2.resize(m.astype(np.uint8),(a2.shape[1],a2.shape[0]),interpolation=cv2.INTER_NEAREST)>0; q=cv2.resize(quilt(a2,m2,110,bad=np.arange(a2.shape[0])[:,None]<.16*a2.shape[0]),(W,H),interpolation=cv2.INTER_CUBIC); k=np.clip(cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/10,0,1)[...,None]; big['floor2']=(a*k+q*(1-k),.7)
c,cm=rd('oppC'); cl=c[int(.36*c.shape[0]):int(.52*c.shape[0]),int(.14*c.shape[1]):int(.33*c.shape[1])]
def ext(n,box): a,m=rd(n); return tilefill(a,m,box)
big['oppC']=(tilefill(c,cm,(.12,.28,.33,.52)),.75)
a,m=rd('oppA'); H,W=m.shape; o=tilefill(a,m,(.12,.43,.45,.53)); big['oppA']=(o,.8)
a,m=rd('oppB'); H,W=m.shape; T=np.vstack([cl,cl[::-1]]); T=np.hstack([T,T[:,::-1]]); T=np.tile(T,(H//T.shape[0]+1,W//T.shape[1]+1,1))[:H,:W].astype('f'); k=np.clip(cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)/20,0,1)[...,None]; big['oppB']=(a*k+T*(1-k),.8)
big['laneN']=(ext('laneN',(.62,.30,.74,.44)),.75)
a,m=rd('far'); m=m.copy(); H,W=m.shape; big['far']=(tilefill(a,m,(.18,.05,.27,.5)),.8)
a,m=rd('red'); big['red']=(tilefill(a,m,(.02,.38,.08,.75)),.7)
a,m=rd('bench'); H,W=m.shape; bigb=a.astype('f'); hs=np.zeros_like(m); q=quilt(cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.resize((cv2.erode(m.astype(np.uint8),np.ones((25,25)))),(W//2,H//2),interpolation=cv2.INTER_NEAREST)>0,90); q=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC); k=np.clip((cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)-12)/8,0,1)[...,None]; big['bench']=(a*k+q*(1-k),1)
big['inside']=(rd('inside')[0].astype('f'),.8)
# ---- small things on one sheet
small['psalm']=rd('psalm')[0]
small['leaf']=cv2.resize(rd('leaf')[0][:,24:],(300,1100))
b,_=rd('base'); small['base']=np.hstack([x:=cv2.resize(b[int(.50*300):int(.81*300),int(.50*2600):int(.865*2600)],(950,190),interpolation=cv2.INTER_CUBIC),x[:,::-1]])
r_,rm=rd('rim'); r_=r_[:40]; rm=rm[:40]; x=r_[:,int(.35*2600):int(.93*2600)]; small['rim']=cv2.resize(np.hstack([x[:,::-1],r_[:,int(.35*2600):]]) if 0 else x,(1900,44))
body=quadcrop('c026',[(120,852),(222,852),(214,948),(120,938)],500,420); small['stool']=wrap('stool',body,1000,420); small['stoolT']=cv2.addWeighted(quadcrop('b081',[(266,700),(423,700),(423,828),(266,828)],240,240),1,np.zeros((240,240,3),np.uint8),0,0)
small['stool2']=wrap('stool2',body[:, ::-1],1000,420); small['stool2T']=small['stoolT'][:, ::-1].copy()
g1=quadcrop('p3',[(255,100),(316,98),(390,365),(338,380)],260,520); g2=quadcrop('p3',[(168,112),(236,106),(200,455),(134,446)],300,520); g4=quadcrop('p3',[(4,250),(98,222),(125,495),(6,535)],340,480); g3=quadcrop('p3',[(80,180),(162,256),(112,335),(50,235)],260,260)
small['log1']=wrap('log1',g1,520,520); small['log2']=wrap('log2',g2,600,520); small['log4']=wrap('log4',g4,680,480); small['log3']=wrap('log3',g3,520,300); small['log5']=wrap('log5',(g1*.82).astype(np.uint8)[:, ::-1],420,460)
end=quadcrop('p3',[(20,275),(90,250),(95,330),(30,350)],100,100)
for i in range(1,6): small['log%dT'%i]=(end*.8).astype(np.uint8)
p4=img('p4'); rk=p4[150:255,205:375]; small['rock']=np.hstack([rk,rk[:,::-1]]); small['rockT']=cv2.resize(rk,(120,120))
small['bin']=wrap('bin',quadcrop('b126',[(172,712),(306,722),(290,880),(180,890)],450,420),900,420); small['binR']=np.full((60,300,3),(118,122,120),np.uint8)
for i in range(0,300,20): small['binR'][8:,i:i+10]=(38,26,70)
bt=np.full((240,240,3),(172,176,172),np.uint8); cv2.circle(bt,(120,120),86,(44,30,74),-1,cv2.LINE_AA); cv2.ellipse(bt,(120,120),(86,86),0,180,360,(22,16,26),-1,cv2.LINE_AA); cv2.circle(bt,(120,120),117,(150,154,150),3,cv2.LINE_AA); small['binT']=bt
for n in ('postW','postS','postN','postT'): small[n]=tilefill(*rd(n),(.2,.3,.8,.8))
small['postW'][int(.47*672):]=cv2.resize(small['postW'][int(.40*672):int(.47*672)],(small['postW'].shape[1],672-int(.47*672))); small['postW'][:int(.02*672)]=small['postW'][int(.05*672)]; small['postT'][:]=(176,170,164)
ld=quadcrop('b110',[(100,868),(330,705),(345,735),(120,935)],600,110); ld=ld[:,150:420]; small['ledge']=np.hstack([ld,ld[:,::-1]]*3) if 1 else (lambda x:np.hstack([x,x[:,::-1],x,x[:,::-1]]))(cv2.resize(rd('mural')[0][int(.895*1215):int(.925*1215),int(.68*2040):int(.90*2040)],(450,110)))
pr=quadcrop('b110',[(330,385),(402,392),(402,455),(345,455)],150,150); small['soffit']=cv2.resize(np.tile(np.hstack([pr,pr[:,::-1]]),(1,6,1)),(1500,100)); small['jambR']=small['jambL']=np.vstack([pr,pr[::-1]]); small['pierR']=cv2.resize(np.tile(np.vstack([pr,pr[::-1]]),(8,1,1)),(80,1300))
nk=rd('nook'); small['nook']=cv2.resize(tilefill(*nk,(.05,.55,.95,.78)),(170,1100))
rs,_=rd('redS'); small['redS']=cv2.resize(rs,(1100,200))
wall=rd('red')[0][int(.55*1430):int(.70*1430),5:40]; small['redL']=cv2.resize(wall,(150,400)); small['redR']=rd('redR')[0]; small['redR'][~rd('redR')[1]]=np.median(wall.reshape(-1,3),0)
sa=quadcrop('e011',[(12,662),(166,652),(166,738),(12,768)],420,230); small['seatA']=sa; small['seatB']=sa[:, ::-1].copy()
st=quadcrop('e011',[(50,618),(95,616),(92,645),(40,648)],300,150); small['seatBT']=st; small['seatAT']=st[:, ::-1].copy()
for n in small:
    h,w=small[n].shape[:2]; W,H=P[n]['W'],P[n]['H']; k=min(1,{'stoolT':.5,'stool2T':.8,'stool2':.5,'seatA':.7,'seatB':.7,'redR':.5,'nook':.6,'pierR':.6,'seatAT':.7,'seatBT':.7,'log4':.9,'postW':.8}.get(n,1)); small[n]=cv2.resize(Tn(small[n]),(int(w*k),int(h*k)),interpolation=cv2.INTER_AREA)
SW=2048; items=sorted(small.items(),key=lambda k:-k[1].shape[0]); x=y=sh=0; pos_={}
sheet=np.zeros((6000,SW,3),np.uint8)
for n,t in items:
    t=Tn(t); h,w=t.shape[:2]
    if x+w+6>SW: x=0;y+=sh;sh=0
    e=cv2.copyMakeBorder(t,3,3,3,3,cv2.BORDER_REPLICATE); sheet[y:y+h+6,x:x+w+6]=e; pos_[n]=(x+3.5,y+3.5,w-1,h-1); x+=w+6; sh=max(sh,h+6)
Hs=(y+sh+3)//4*4; sheet=sheet[:Hs]; cv2.imwrite(OUT+'small.jpg',sheet,[1,86]); print('sheet',sheet.shape)
for n,(a,f) in big.items():
    a=Tn(a); a=cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_AREA) if f<1 else a; cv2.imwrite(OUT+n+'.jpg',a,[1,82]); print(n,a.shape,os.path.getsize(OUT+n+'.jpg')//1024,'KB')
# ---- meshes
M=[]
def out(n,t,P_,UV,I): M.append(dict(n=n,t=t,p=[int(round(v*1000)) for v in np.array(P_).ravel()],u=[int(round(v*4096)) for v in np.array(UV).ravel()],i=[int(v) for v in np.array(I).ravel()]))
for n,p in P.items():
    if n in ('slats','shade','sheet'): continue
    g=p['g']; nv,nu=g.shape[0]-1,g.shape[1]-1; t=n if n in big else 'small'; U,V_=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1))
    if n in small: x,y,w,h=pos_[n]; uv=np.stack([(x+U*w)/SW,1-(y+V_*h)/Hs],-1)
    else: uv=np.stack([U,1-V_],-1)
    if n.endswith('T') and p.get('ring'):  # the tops are seen flat
        c=g[-1].mean(0); q=g-c; r=np.hypot(q[...,0],q[...,2]).max(); x,y,w,h=pos_[n]; uv=np.stack([(x+(.5+.46*q[...,0]/r)*w)/SW,1-(y+(.5-.46*q[...,2]/r)*h)/Hs],-1)
    if n=='archF':
        xs=np.r_[-14.3,np.linspace(AL,AC+AW,49),-7.6]; f=lambda x,h:((x,h,ad(x)),((x+14.3)/6.7,(h-G)/(HT-G))); A=[f(x,HT) for x in xs]+[f(x,ah(x)) for x in xs[1:-1]]+[f(-14.3,ah(AL)),f(-7.6,ah(AC+AW)),f(-14.3,G),f(AL,G),f(AC+AW,G),f(-7.6,G)]; N=len(xs); lo=[N+N-2]+list(range(N,N+N-2))+[N+N-1]
        I=[]; 
        for i in range(N-1): I+=[lo[i],lo[i+1],i+1,lo[i],i+1,i]
        e=2*N; I+=[e,e+1,lo[1],e,lo[1],lo[0],e+2,e+3,lo[-1],e+2,lo[-1],lo[-2]]; out(n,t,[a[0] for a in A],[a[1] for a in A],I); continue
    if n=='oppB':
        f=lambda x,h:((x,h,lerp(-8.37,-8.2,(x+9.1)/-3.4)),((x+9.1)/-3.4,(h+.2)/(HT+.2))); T=[ra(t) for t in np.linspace(0,1,41)]; A=[f(-9.1,HT)]+[f(x,HT) for x,_ in T]+[f(-12.5,HT)]+[f(-9.1,RS)]+[f(x,h) for x,h in T]+[f(-12.5,RS)]; N=43; I=[]
        for i in range(N-1): I+=[N+i,N+i+1,i+1,N+i,i+1,i]
        out(n,t,[a[0] for a in A],[a[1] for a in A],I); continue
    if n=='window':  # an opening where the glass is
        f=lambda d,h:((XW,h,d),((d+1.85)/(DF+1.85),(h-G)/(HT-G))); c=(WD0+WD1)/2; w=(WD0-WD1)/2; T=[(c+w*np.cos(t),WS+(WT-WS)*np.sin(t)) for t in np.linspace(0,pi,33)]
        A=[f(-1.85,HT)]+[f(d,HT) for d,_ in T]+[f(DF,HT)]+[f(-1.85,WB)]+[f(d,h) for d,h in T]+[f(DF,WB)]+[f(-1.85,G),f(DF,G),f(WD0,WB),f(WD1,WB)]; N=35; I=[]
        for i in range(1,N-2): I+=[N+i,N+i+1,i+1,N+i,i+1,i]
        e=2*N; I+=[N,e+2,N+1, N,N+1,1, N,1,0, e+3,N+N-1,N-1, e+3,N-1,N-2, e+3,N-2,N+N-2, e,e+1,N+N-1, e,N+N-1,N]
        out(n,t,[a[0] for a in A],[a[1] for a in A],I); continue
    if n=='bench':
        A=[(-6.78,BH,BC[1])]; r=BR-.035; 
        for w in np.linspace(pi/2+.06,-pi/2-.06,65): A.append((BC[0]-r*np.cos(w),BH,BC[1]+r*np.sin(w)))
        out(n,t,A,[((x+8.21)/1.43,1-(d+2.17)/-2.71) for x,_,d in A],[v for i in range(1,65) for v in (0,i,i+1)]); continue
    i=np.arange((nu+1)*(nv+1)).reshape(nv+1,nu+1); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel(); out(n,t,g,uv,np.r_[np.c_[d,c,b],np.c_[d,b,a]])
from geom import _c
# leaves and flowers: where the photos show them, brought out from the wall, in their own colours
rg=np.random.default_rng(5); LV=[]
def leaves(n,N,pos,reg):
    a,m=rd(n); H_,W_=m.shape; b=cv2.GaussianBlur(a,(0,0),2.5); h=cv2.cvtColor(b,cv2.COLOR_BGR2HSV).astype(int); g=(h[...,0]>34)&(h[...,0]<100)&(h[...,1]>28); r=((h[...,0]>150)|(h[...,0]<5))&(h[...,1]>95); d=cv2.boxFilter((g|r).astype('f'),-1,(61,61)); ok=m&(d>.33)&(g|r)&(h[...,2]>60)
    ys,xs=np.where(ok); u=xs/W_;v=ys/H_; k=(u>reg[0])&(u<reg[2])&(v>reg[1])&(v<reg[3]); ys,xs=ys[k],xs[k]; i=rg.choice(len(ys),min(N,len(ys)),False)
    for y,x in zip(ys[i],xs[i]):
        p=pos(x/W_,y/H_,min(1,(d[y,x]-.33)*1.6)); c=b[y,x][::-1]; LV.append([round(float(q)*1000) for q in p]+[int(q) for q in c]+[int(r[y,x])])
leaves('window',3000,lambda u,v,q:(XW-.05-rg.uniform(0,.15+.62*q),lerp(HT,G,v)+rg.normal(0,.03),lerp(-1.85,DF,u)+rg.normal(0,.03)),(0,0,1,.62))
leaves('archF',1500,lambda u,v,q:(lerp(-14.3,-7.6,u),lerp(HT,G,v),ad(-10)-.05-rg.uniform(0,.12+.5*q)),(.18,0,1,.60))
print('leaves',len(LV),sum(l[6] for l in LV))
json.dump(dict(m=M,g=_c,l=LV),open(OUT+'street.json','w'),separators=(',',':')); print(len(M),'meshes',sum(len(m['i'])//3 for m in M),'triangles',os.path.getsize(OUT+'street.json')//1024,'KB'); os.system('du -sh '+OUT)
