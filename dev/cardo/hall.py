# The inner corner of the exhibition hall. Visitors stood in front of it, so paint.py left it out; single frames show it, each part at a moment when nobody hid it.
import sys,os,shutil; sys.argv=['x']
from geo import *
from model import P
def warp(n,W,h0,h1,ppm):
    L=[0]
    for a,b in zip(W,W[1:]): L.append(L[-1]+np.hypot(b[0]-a[0],b[1]-a[1]))
    w=round(L[-1]*ppm); h=round((h1-h0)*ppm); u=(np.arange(w)+.5)/ppm; v=h1-(np.arange(h)+.5)/ppm; X=np.interp(u,L,[p[0] for p in W]); D=np.interp(u,L,[p[1] for p in W]); g=np.stack([np.tile(X,(h,1)),np.tile(v[:,None],(1,w)),np.tile(D,(h,1))],-1).reshape(-1,3)
    q,z=proj(n,g); I=cv2.imread(f'img2/{n}.jpg'); k=I.shape[1]/720; q=np.where(z[:,None]>0,q,-99).astype('f').reshape(h,w,2); b=((q[...,0]>2)&(q[...,0]<717)&(q[...,1]>2)&(q[...,1]<1277)).astype('f'); return cv2.remap(I,q[...,0]*k+k/2-.5,q[...,1]*k+k/2-.5,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f'),b
def put(name,a,al,x0,top,ppm):   # a painted piece into the surface's picture, al = how much of it
    f=f'tex/{name}.png'; g=f'tex/{name}.m.png'
    for z in (f,g):
        if not os.path.exists(z+'.0'): shutil.copy(z,z+'.0')
    T=cv2.imdecode(np.fromfile(f+'.0',np.uint8),1).astype('f'); M=cv2.imdecode(np.fromfile(g+'.0',np.uint8),0); y0=round((TOP[name]-top)*ppm); h,w=a.shape[:2]; h=min(h,T.shape[0]-y0); w=min(w,T.shape[1]-x0); al=al[:h,:w]; s=slice(y0,y0+h),slice(x0,x0+w)
    al=np.where(M[s]==0,(al>0)*1.,al); T[s]=T[s]*(1-al[...,None])+a[:h,:w]*al[...,None]; m=M[s]; m[al>.3]=255; M[s]=m; cv2.imwrite(f,np.clip(T,0,255)); cv2.imwrite(g,M); print(name,T.shape,M.mean()/255)
TOP={n:P[n]['V'][:,1].max() for n in ('h3','h4')}
def size(n): p=P[n]; a=cv2.imread(f'tex/{n}.png'); return a.shape[0]/(p['V'][:,1].max()-p['V'][:,1].min())
# back wall: d -1.6 .. 4.25
q=size('h4'); W=[(-13.85,-1.6),(-13.85,4.25)]; A,_=warp('j016',W,-3.72,1.6,q); B,_=warp('j018',W,-3.72,1.6,q); k=q/81.9; X=lambda v:int((v-572)*k); Y=lambda v:int(v*k)
Z=A.copy(); Z[:Y(232),:X(738)]=B[:Y(232),:X(738)]
wall=np.median(A[:,X(893):X(909)],1)[:,None]; wall=cv2.GaussianBlur(wall,(1,31),0); R=A[:,X(842):X(1052)][:,::-1]    # clean wall between the pictures; wall and railing right of the visitors
x0,x1=X(604),X(832); n=x1-x0; low=np.concatenate([R[:,::-1],R],1)[:,-n:]; e=Y(296); Z[e:,x0:x1]=low[e:]
rng=np.random.default_rng(1); grain=lambda s:cv2.GaussianBlur(rng.normal(0,4,s).astype('f'),(0,0),1.2)[...,None]*1.5
c=slice(Y(226),e); Z[c,x0:x1]=wall[c]+grain((e-Y(226),n)); white=np.median(A[Y(282):Y(289),X(920):X(1022)],(0,1))
for a,b in ((628,742),(770,832)):
    s=slice(Y(226),Y(291)),slice(X(a),X(b)); Z[s]=white+grain(Z[s].shape[:2])
s=slice(Y(198),Y(226)),slice(X(742),X(771)); Z[s]=wall[s[0]]+grain(Z[s].shape[:2])
al=np.ones(Z.shape[:2],'f'); r=int(.5*q); al[:,-r:]=np.linspace(1,0,r); al[:int(.15*q)]*=np.linspace(0,1,int(.15*q))[:,None]; put('h4',Z,al,0,1.6,q)
# long wall under the arched window
q=size('h3'); W=[(-5.29,.22),(-5.35,.1),(-7.1,-.05),(-11.8,-1.25),(-13.85,-1.6)]; A,b=warp('j014',W,-3.72,1.6,q); C,bc=warp('j011',W,-3.72,1.6,q); A=np.where(bc[...,None]>0,C,A); b=np.maximum(b,bc); u=(np.arange(A.shape[1])/q)[None]
k=A.shape[0]/580; y0,y1=int(385*k),int(545*k); x=int(862*A.shape[1]/989); n=A.shape[1]-x; c=cv2.resize(A[y0:y1,x-n:x][:,::-1],(n,y1-y0)); f=np.clip(np.arange(n)/12,0,1)[None,:,None]*np.clip(np.minimum(np.arange(y1-y0),np.arange(y1-y0)[::-1])/10,0,1)[:,None,None]; A[y0:y1,x:]=A[y0:y1,x:]*(1-f)+c*f   # a visitor's shadow
al=b*np.clip((u-2.35)/.35,0,1); put('h3',A,al,0,1.6,q)
