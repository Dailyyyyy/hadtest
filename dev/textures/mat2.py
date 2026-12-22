import cv2,numpy as np
rng=np.random.default_rng(3)
a=cv2.imread('tex/logo.png'); L=cv2.GaussianBlur(a.max(2).astype(np.float32),(0,0),1.5)
cor=np.zeros(L.shape,np.uint8)
for s in [[(58,95),(85,480),(108,800)],[(276,30),(240,400),(227,557),(231,691),(260,770),(300,812),(350,815),(392,785)],[(50,480),(255,467)],[(265,605),(300,440),(332,343),(360,315),(385,318),(400,480),(415,605)],[(280,492),(408,470)]]:
    cv2.polylines(cor,[np.int32(s)],False,1,50)
cor[:, 430:]=1; cor[:,1000:]=0; cor[:60,430:]=0
hi=np.where(np.arange(L.shape[1])<430,150,105)[None]; al=np.clip((hi-L)/45,0,1)*cor
n,lab,s,_=cv2.connectedComponentsWithStats((al>.4).astype(np.uint8)); keep=np.isin(lab,[i for i in range(1,n) if s[i,4]>1500]).astype(np.uint8)
al*=cv2.dilate(keep,np.ones((5,5)))
al=(al*255).astype(np.uint8)
B=(al>60).astype(np.uint8)*255
for st,t in [([(62,120),(88,480),(112,800)],22),([(268,70),(238,400),(226,557),(231,691),(260,775),(300,818),(345,822),(385,800)],24),([(62,480),(250,467)],17),([(275,610),(303,440),(330,350),(355,322),(382,340),(400,480),(410,600)],20),([(290,492),(404,474)],14)]:
    cv2.polylines(B,[np.int32(st)],False,255,t,cv2.LINE_AA)
B=cv2.morphologyEx(B,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)); B=cv2.GaussianBlur(B,(0,0),4).astype(np.float32); al=np.clip((B-105)/45,0,1)
cv2.imwrite('web/tex/logo.png',np.dstack([np.full(a.shape,255,np.uint8),(al*255).astype(np.uint8)]))
exec(open('rect.py').read().split('for k,(f,q,s)')[0]); f,q,s=J['W3']
w=cv2.warpPerspective(F(f),cv2.getPerspectiveTransform(np.float32(q),np.float32([(0,0),(s[0],0),s,(0,s[1])])),s,flags=cv2.INTER_CUBIC).astype(np.float32)
bd=np.median(w[380:520,92:112].reshape(-1,3),0); tp=np.median(w[262:282,200:372].reshape(-1,3),0); gr=np.clip((np.arange(600)-285)/260,0,1)[:,None,None]; fill=np.zeros_like(w)+tp*(1-gr)+bd*gr+cv2.GaussianBlur(rng.normal(0,5,w.shape[:2]).astype(np.float32),(0,0),1.2)[...,None]
row=w[238:246].mean(0); fill[:,372:]=row[None,372:]
b2=cv2.imread('tex/W2.png').astype(np.float32); fill[545:]=b2[545:]
m=np.zeros(w.shape[:2],np.uint8); cv2.fillPoly(m,[np.int32([(182,285),(440,292),(440,600),(125,600),(130,545),(140,480)])],1)
m=cv2.GaussianBlur(m.astype(np.float32),(0,0),7)[...,None]; w=w*(1-m)+fill*m; cv2.imwrite('web/tex/W3.jpg',np.clip(w,0,255),[1,88])
g=np.full((512,512),0,np.float32)
for sg,am in((1,5),(5,30),(24,150)): 
    r=rng.normal(0,1,(512,512)).astype(np.float32); r=np.tile(r,(3,3)); g+=am*cv2.GaussianBlur(r,(0,0),sg)[512:1024,512:1024]
cv2.imwrite('web/tex/paver.jpg',np.clip(np.dstack([g+212,g+218,g+222]),0,255),[1,84])
cv2.imwrite('m3.jpg',np.hstack([255-cv2.resize((al*255).astype(np.uint8),(680,600))[...,None].repeat(3,2),cv2.imread('web/tex/W3.jpg'),cv2.resize(cv2.imread('web/tex/paver.jpg'),(600,600))]))
