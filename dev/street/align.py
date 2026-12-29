# similarity from the solved cameras to the plan: matches front.jpg / opp.jpg / street.jpg (known plan places) to triangulated points
import pycolmap as pc,numpy as np,cv2,sys,json
R=pc.Reconstruction(sys.argv[1]); T='/home/user/hadtest/web/tex/'; db=pc.Database.open('db.db') if hasattr(pc.Database,'open') else pc.Database('db.db')
print(R.summary()); from collections import Counter; print(Counter(i.name[0] for i in R.images.values() if i.has_pose))
def plan(name,x,y,W,H):
    u,v=x/W,1-y/H
    if name=='front': return (-3+5.2*u, -.04+3.84*v, -5.3)
    if name=='opp': return (1.55-7.25*u, -.1+5.1*v, -8.1)
    return (-3.77+5.52*u,-.04,-8.1+2.8*v)
A=[];B=[];src=[]
sift=cv2.SIFT_create(6000)
ims=[i for i in R.images.values() if i.has_pose and i.name[0] in 'ab'][::3]
for nm in ['front','opp','street']:
    im=cv2.imread(T+nm+'.jpg',0); f=1200/max(im.shape); im=cv2.resize(im,None,fx=f,fy=f); k,dn=sift.detectAndCompute(im,None); dn=np.sqrt(dn/dn.sum(1,keepdims=True)); hits={}
    for I in ims:
        g=cv2.imread('img/'+I.name,0); kk,dd=sift.detectAndCompute(g,None); dd=np.sqrt(dd/dd.sum(1,keepdims=True))
        m=cv2.FlannBasedMatcher({'algorithm':1,'trees':4},{'checks':64}).knnMatch(dn.astype('f'),dd.astype('f'),k=2); m=[a for a,b in m if a.distance<.75*b.distance]
        if len(m)<12: continue
        P=np.float32([k[a.queryIdx].pt for a in m]);Q=np.float32([kk[a.trainIdx].pt for a in m]); H,ok=cv2.findHomography(P,Q,cv2.RANSAC,4)
        if H is None or ok.sum()<14: continue
        pts=[(p.xy,p.point3D_id) for p in I.points2D if p.has_point3D()]; xy=np.array([p[0] for p in pts])
        for a,o,q in zip(m,ok[:,0],Q):
            if not o: continue
            d=np.hypot(*(xy-q).T); j=d.argmin()
            if d[j]<2.0: hits[(a.queryIdx,pts[j][1])]=1
    for (qi,pid) in hits:
        x,y=k[qi].pt; p=plan(nm,x,y,im.shape[1],im.shape[0]); A.append(R.points3D[pid].xyz); B.append((p[0],p[1],-p[2])); src.append(nm)
    print(nm,len(hits))
A=np.array(A);B=np.array(B);src=np.array(src)
def fit(a,b,w=None):
    ca,cb=a.mean(0),b.mean(0); U,s,Vt=np.linalg.svd((b-cb).T@(a-ca)); D=np.diag([1,1,np.sign(np.linalg.det(U@Vt))]); r=U@D@Vt; k=(s*np.diag(D)).sum()/((a-ca)**2).sum(); return k,r,cb-k*r@ca
rng=np.random.default_rng(1); best=0
def run(sel,th):
    global best; a,b=A[sel],B[sel]; best=0
    for _ in range(3000):
        q=rng.choice(len(a),4,False); k,r,t=fit(a[q],b[q]); e=np.linalg.norm(k*a@r.T+t-b,axis=1); n=(e<th).sum()
        if n>best: best=n; bi=e<th
    for _ in range(5): k,r,t=fit(a[bi],b[bi]); e=np.linalg.norm(k*a@r.T+t-b,axis=1); bi=e<th
    print('inliers',bi.sum(),'of',len(a),'rms',np.sqrt((e[bi]**2).mean())); return k,r,t
k,r,t=run(np.isin(src,['front','street']),.12)
e=k*A@r.T+t-B
for s in ['front','opp','street']:
    q=e[src==s]; q=q[np.linalg.norm(q,axis=1)<.8]; print(s,'median error x,h,-d',np.median(q,0).round(3) if len(q) else '')
json.dump({'k':float(k),'r':r.tolist(),'t':t.tolist()},open('align.json','w'))
