# The studio floor, laid from its own stones: straightened from two large photos, cut out one by one and laid in a pattern of the same sizes (one unit is about 16 cm)
import cv2,numpy as np
k=4284/1400; fq=lambda p,y0,o:np.float32([(x*k,(y-o)*k+y0) for x,y in p]); U=190
def rect(n,q,wh): im=cv2.imread(f'new/{n}.png'); M=cv2.getPerspectiveTransform(q,np.float32([(0,0),(wh[0],0),wh,(0,wh[1])])); return im,M
im,M=rect('2434',fq([(655,883),(918,890),(947,1016),(643,1008)],4250,657),(3,2)); Mi=np.linalg.inv(M)
st=[]
def cut(im,Mi,quad,w,h):
    e=.05; q=np.float32(quad); q=cv2.perspectiveTransform(q[None],Mi)[0]; T=cv2.getPerspectiveTransform(np.float32([(0,0),(w,0),(w,h),(0,h)]),q); i=np.float32([[(e,e),(w-e,e),(w-e,h-e),(e,h-e)]]); W,H=int(w*U),int(h*U)
    s=cv2.warpPerspective(im,cv2.getPerspectiveTransform(cv2.perspectiveTransform(i,T)[0],np.float32([(0,0),(W,0),(W,H),(0,H)])),(W,H),flags=cv2.INTER_AREA).astype(np.float32)
    s=cv2.bilateralFilter(s,5,9,1.5); lo=cv2.GaussianBlur(s,(0,0),U*.42,borderType=cv2.BORDER_REFLECT); m=s.mean((0,1)); st.append((w,h,s*(m/lo)/m))
R=lambda x0,y0,x1,y1:[(a/86-6,b/86-4) for a,b in((x0,y0),(x1,y0),(x1,y1),(x0,y1))]
for x0,y0,x1,y1,w,h in((176,84,346,250,2,2),(91,253,257,334,2,1),(260,257,430,423,2,2),(350,170,432,252,1,1),(434,343,515,426,1,1),(518,348,776,513,3,2),(607,260,779,345,2,1),(258,427,340,592,1,2),(170,510,253,590,1,1),(781,436,864,603,1,2),(691,521,775,604,1,1)): cut(im,Mi,R(x0,y0,x1,y1),w,h)
im,M=rect('2419',fq([(863,449),(1022,415),(1180,612),(980,655)],3700,0),(2,3)); Mi=np.linalg.inv(M); D=lambda p:[(x/86-6,(y-859)/86-4) for x,y in p]
for p,w,h in(([(95,1072),(410,1086),(413,1279),(102,1271)],3,2),([(202,963),(406,988),(408,1078),(203,1063)],2,1),([(414,991),(598,1003),(603,1192),(416,1183)],2,2),([(608,1103),(690,1112),(690,1195),(608,1191)],1,1),([(420,1190),(510,1195),(512,1380),(422,1378)],1,2),([(518,1198),(690,1203),(692,1468),(520,1458)],2,3),([(322,1288),(415,1288),(416,1380),(322,1380)],1,1)): cut(im,Mi,D(p),w,h)
cv2.imwrite('stu/st.jpg',np.hstack([cv2.copyMakeBorder(np.clip(s*150,0,255).astype(np.uint8),0,3*U+4-s.shape[0],0,6,0) for _,_,s in st]))
N=24; P=4096; c=P/N; rng=np.random.default_rng(21); used=np.zeros((N,N),bool); out=np.zeros((P,P,3),np.float32); H=np.zeros((P,P),np.float32); tone=np.float32([163,185,201]) # the mean colour of the floor so far
n1=lambda s,a:(lambda q:q/q.std()*a)(cv2.GaussianBlur(np.tile(rng.normal(0,1,(P//4,P//4)).astype('f'),(1,1)),(0,0),s,borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT))
wob=cv2.resize(n1(1.1,.7)+n1(4,.8)+n1(16,1.1),(P,P),interpolation=cv2.INTER_CUBIC)*1.25; sizes=[(3,2),(2,3),(2,2),(3,2),(2,2),(2,1),(1,2),(1,1)]; last=[]
yy,xx=np.mgrid[0:P,0:P]
for j in range(N):
    for i in range(N):
        if used[j,i]: continue
        s=(1,1)
        for t in range(12):
            q=sizes[rng.integers(8)]
            if not used[np.ix_(np.arange(j,j+q[1])%N,np.arange(i,i+q[0])%N)].any(): s=q; break
        used[np.ix_(np.arange(j,j+s[1])%N,np.arange(i,i+s[0])%N)]=True; C=[]
        for a,(w,h,t) in enumerate(st):
            for r in(0,1):
                ww,hh=(h,w) if r else(w,h)
                if ww>=s[0] and hh>=s[1]: C.append((a,r,ww*hh-s[0]*s[1]))
        best=min(x[2] for x in C); C=[x for x in C if x[2]<=best+2]; f=[x for x in C if x[0] not in last[-5:]] or C; a,r,_=f[rng.integers(len(f))]; last.append(a); t=st[a][2]; t=np.rot90(t) if r else t
        W,Hh=s[0]*U,s[1]*U; oy=rng.integers(t.shape[0]-Hh+1); ox=rng.integers(t.shape[1]-W+1); t=t[oy:oy+Hh,ox:ox+W]; t=t[::-1] if rng.random()<.5 else t; t=t[:,::-1] if rng.random()<.5 else t
        x0,y0,x1,y1=int(i*c),int(j*c),int(round((i+s[0])*c)),int(round((j+s[1])*c)); w,h=x1-x0,y1-y0; t=cv2.resize(t.copy(),(w,h),interpolation=cv2.INTER_AREA); t=t.mean(2,keepdims=True)*.75+t*.25; t=t/t.mean((0,1)); col=tone*(1+rng.normal(0,.03))*(1+np.float32([-1,0,.6])*np.clip(rng.normal(.006,.014),-.012,.035))
        X,Y=np.arange(w)[None],np.arange(h)[:,None]; ys,xs=np.arange(y0,y1)%P,np.arange(x0,x1)%P; e=np.minimum(np.minimum(X,w-1-X),np.minimum(Y,h-1-Y))+wob[np.ix_(ys,xs)]; g=np.clip((e-1.9)/2.6,0,1); sh=1-.16*np.exp(-np.clip(e-4,0,99)/7)
        out[np.ix_(ys,xs)]=(col*(1+(t-1)*.9)*sh[...,None])*g[...,None]+tone*np.float32([.47,.50,.53])*(1-g[...,None])
old=np.float32([142,174,201]); out*=old/out.reshape(-1,3).mean(0); print(len(st),out.std())
m=np.clip(out,0,255).astype(np.uint8); cv2.imwrite('stu/floor.png',m); cv2.imwrite('stu/k.jpg',np.hstack([cv2.resize(m,(1300,1300),interpolation=3),m[:1300,:1300]]))
