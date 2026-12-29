# Flat things seen in many frames of the studio video: every good frame is laid exactly over the picture already in the tour, and they are combined into a sharper one
import cv2,numpy as np,sys,os
T='/home/user/hadtest/web/tex/'; O='stu/out/'; G=lambda a:cv2.cvtColor(a,6)
VID=sys.argv[1]
JOBS={ # name: (from s, to s, scale of the result, how many frames)
'W1':(23.6,26.4,2,16),'niche':(47.5,54.8,2,18),'peg':(31.5,36.6,2,22),'notice':(30.8,33.2,2,20),'blue':(26.0,29.5,1.6,14),'chestt':(27.8,30.0,2,14),'chestf':(27.8,30.2,1.5,14)}
def job(n):
    t0,t1,K,N=JOBS[n]; cv2.setNumThreads(1); base=cv2.imread(T+n+'.jpg'); H,W=base.shape[:2]; f=min(1,900/max(H,W)); bs=cv2.resize(base,None,fx=f,fy=f,interpolation=3); cl=cv2.createCLAHE(3,(8,8)); s=cv2.SIFT_create(5000,contrastThreshold=.015); kb,db=s.detectAndCompute(cl.apply(G(bs)),None)
    c=cv2.VideoCapture(VID); c.set(0,t0*1000); R=[]; i=0
    while c.get(0)<t1*1000:
        ok,a=c.read(); i+=1
        if not ok: break
        if i%2: continue
        ka,da=s.detectAndCompute(cl.apply(G(a)),None)
        if da is None: continue
        m=[x for x,y in cv2.BFMatcher().knnMatch(da,db,k=2) if x.distance<.8*y.distance]
        if len(m)<14: continue
        P=np.float32([ka[x.queryIdx].pt for x in m]); Q=np.float32([kb[x.trainIdx].pt for x in m])/f; M,inl=cv2.findHomography(P,Q,cv2.RANSAC,5)
        if M is None or inl.sum()<12: continue
        q=cv2.perspectiveTransform(np.float32([[(0,0),(W,0),(W,H),(0,H)]]),np.linalg.inv(M))[0]; ar=cv2.contourArea(q)
        if not cv2.isContourConvex(q.reshape(-1,1,2)) or ar<4000: continue
        R.append((c.get(0)/1000,int(inl.sum()),ar,M,a,cv2.warpPerspective(np.full(a.shape[:2],255,np.uint8),M,(W,H)).mean()/255))
    if len(R)<3: return n,'frames',len(R)
    w,h=int(W*K),int(H*K); Z=np.diag([K,K,1.]); B=cv2.resize(base,(w,h),interpolation=2).astype('f'); L=[]
    for t,ni,ar,M,a,cov in R:
        x=cv2.warpPerspective(a,Z@M,(w,h),flags=cv2.INTER_LANCZOS4); L.append((cv2.Laplacian(cv2.resize(G(x),None,fx=.5,fy=.5),cv2.CV_32F).var()*cov**2*min(1,ni/30),t,x,cv2.warpPerspective(np.full(a.shape[:2],1,np.float32),Z@M,(w,h)),ar))
    L.sort(key=lambda r:-r[0]); L=L[:N]; ref=G(L[0][2]); dis=cv2.DISOpticalFlow_create(1); yy,xx=np.mgrid[0:h,0:w].astype('f'); acc=0; wt=0; X=[];M_=[]
    for sc,t,x,m,ar in L:
        fl=cv2.GaussianBlur(dis.calc(ref,G(x),None),(0,0),6*K); fl=np.clip(fl,-14*K,14*K); x=cv2.remap(x,xx+fl[...,0],yy+fl[...,1],cv2.INTER_CUBIC).astype('f'); m=cv2.erode(cv2.remap(m,xx+fl[...,0],yy+fl[...,1],1),np.ones((9,9))); X.append(x); M_.append(m)
    r=X[0]; lr=cv2.GaussianBlur(r,(0,0),20*K)
    for j,(x,m) in enumerate(zip(X,M_)):
        x=x*((lr+8)/(cv2.GaussianBlur(x,(0,0),20*K)+8)); d=np.abs(cv2.GaussianBlur(x,(0,0),2*K)-cv2.GaussianBlur(r,(0,0),2*K)).max(-1); k=m*np.exp(-(d/14)**2)*(L[j][0]/L[0][0]); acc=acc+x*k[...,None]; wt=wt+k
    o=np.where(wt[...,None]>.15,acc/np.maximum(wt,.01)[...,None],B); m=np.clip(cv2.GaussianBlur((wt>.15).astype('f'),(0,0),4*K)*2-1,0,1)[...,None]
    o=o*((cv2.GaussianBlur(B,(0,0),25*K)+4)/(cv2.GaussianBlur(o,(0,0),25*K)+4)); o=o+1.1*(o-cv2.GaussianBlur(o,(0,0),1.3*K)); lo=cv2.GaussianBlur(B,(0,0),3); o=o*m+B*(1-m); o=np.clip(o,0,255).astype(np.uint8); cv2.imwrite(O+n+'_v.png',o)
    return n,'frames',len(R),'used',len(L),'best t',round(L[0][1],2),'area',int(L[0][4]),'covered',round(float((wt>.15).mean()),2)
if __name__=='__main__':
    from multiprocessing import Pool
    with Pool(4) as p:
        for r in p.imap_unordered(job,sys.argv[2:] or JOBS): print(*r,flush=True)
    
