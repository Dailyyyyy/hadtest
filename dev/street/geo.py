import pycolmap as pc,numpy as np,cv2,json
R=pc.Reconstruction('out/1'); al=json.load(open('align.json')); k,r,t=al['k'],np.array(al['r']),np.array(al['t'])
def toplan(X): Y=k*np.asarray(X)@r.T+t; return Y*np.array([1,1,-1])   # x,h,d
def fromplan(P): P=np.asarray(P,float)*np.array([1,1,-1]); return (P-t)@r/k
IM={i.name[:-4]:i for i in R.images.values()}
def cam(n):
    I=IM[n]; T=I.cam_from_world(); C=R.cameras[I.camera_id]; f,cx,cy,k1=C.params; return T.rotation.matrix(),np.array(T.translation),f,cx,cy,k1
def centre(n): a,b,*_=cam(n); return toplan(-a.T@b)
def proj(n,P):
    a,b,f,cx,cy,k1=cam(n); X=fromplan(P)@a.T+b; z=X[...,2]; x=X[...,0]/z; y=X[...,1]/z; q=1+k1*(x*x+y*y); return np.stack([f*x*q+cx,f*y*q+cy],-1),np.where(z>0,z*k,-1)
_c={}
def img(n):
    if n not in _c: _c[n]=cv2.imread('img/'+n+'.jpg')
    return _c[n]
def rect(n,o,u,v,W,H,ppm):  # o + s*u + t*v , s right, t down; metres
    s,tt=np.meshgrid((np.arange(int(W*ppm))+.5)/ppm,(np.arange(int(H*ppm))+.5)/ppm); P=np.array(o)+s[...,None]*np.array(u)+tt[...,None]*np.array(v)
    p,z=proj(n,P.reshape(-1,3)); p=p.reshape(s.shape+(2,)).astype('f'); I=img(n); out=cv2.remap(I,p[...,0],p[...,1],cv2.INTER_CUBIC if 0 else cv2.INTER_LINEAR,borderValue=(0,0,0)); m=(z.reshape(s.shape)>.05)&(p[...,0]>1)&(p[...,1]>1)&(p[...,0]<I.shape[1]-2)&(p[...,1]<I.shape[0]-2); return out,m
pts=np.array([p.xyz for p in R.points3D.values() if p.error<1.2 and p.track.length()>3]); col=np.array([p.color for p in R.points3D.values() if p.error<1.2 and p.track.length()>3]); Q=toplan(pts)
def hit(n,px,py,ax,val,hs=1000):  # sheet pixel (image scaled to height hs) -> plan point where the ray meets coordinate ax=val
    a,b,f,cx,cy,k1=cam(n); s=img(n).shape[0]/hs; x=(px*s-cx)/f; y=(py*s-cy)/f; ux,uy=x,y
    for _ in range(4): q=1+k1*(ux*ux+uy*uy); ux,uy=x/q,y/q
    C=centre(n); D=toplan((np.array([ux,uy,1])-b)@a)-C; return (C+D*(val-C[ax])/D[ax])
