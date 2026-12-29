# The three pictures over the Zoola, from the one large photo that shows all of them, laid over the pictures already in the tour
import cv2,numpy as np
T='/home/user/hadtest/web/tex/'; G=lambda a:cv2.cvtColor(a,6); im=cv2.imread('new/2433.png'); s=cv2.SIFT_create(9000); cl=cv2.createCLAHE(3,(8,8))
for n,K,box in(('painting',1.6,(500,1150,2200,2300)),('draw',2,(850,2400,1850,3600)),('photo',2,(1900,2400,2550,3280)),('draw-big',1.3,(850,2400,1850,3600)),('photo-big',1.3,(1900,2400,2550,3280))):
    b=cv2.imread(T+n+'.jpg'); H,W=b.shape[:2]; x0,y0,x1,y1=box; a=im[y0:y1,x0:x1]; kb,db=s.detectAndCompute(cl.apply(G(b)),None); ka,da=s.detectAndCompute(cl.apply(G(a)),None); m=[x for x,y in cv2.BFMatcher().knnMatch(da,db,k=2) if x.distance<.78*y.distance]
    M,i=cv2.findHomography(np.float32([ka[x.queryIdx].pt for x in m]),np.float32([kb[x.trainIdx].pt for x in m]),cv2.RANSAC,4); w,h=int(W*K),int(H*K); o=cv2.warpPerspective(a,np.diag([K,K,1.])@M,(w,h),flags=cv2.INTER_LANCZOS4 if n!='x' else 3,borderMode=cv2.BORDER_REPLICATE)
    q=cv2.perspectiveTransform(np.float32([[(0,0),(W,0),(W,H),(0,H)]]),np.linalg.inv(M))[0]; print(n,len(m),int(i.sum()),'photo pixels',np.linalg.norm(q[1]-q[0]).round(),'x',np.linalg.norm(q[3]-q[0]).round(),'result',w,h); cv2.imwrite('stu/out/'+n+'_raw.png',o)
