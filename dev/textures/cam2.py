import cv2,numpy as np
from cam import PT,pos,proj,ground,plane
F=1109.31
def init(cx,ch,cd,tx,th,td):
    c=np.array([cx,ch,-cd],float); z=np.array([tx,th,-td],float)-c; z/=np.linalg.norm(z); x=np.cross(z,[0,1,0]); x/=np.linalg.norm(x); y=np.cross(z,x); R=np.stack([x,y,z]); return cv2.Rodrigues(R)[0],(-R@c).reshape(3,1)
def solve(n,g,drop=()):
    p=[q for i,q in enumerate(PT[n]) if i not in drop]; w=np.float64([(x,h,5.3) for (x,h),_ in p]); q=np.float64([b for _,b in p]); K=np.float64([[F,0,600],[0,F,800],[0,0,1]]); r,t=init(*g)
    r,t=cv2.solvePnPRefineLM(w,q,K,None,r,t); e=np.linalg.norm(cv2.projectPoints(w,r,t,K,None)[0][:,0]-q,axis=1); return e.mean(),F,K,r,t,e
def cams(): return {'2414':solve('2414',(-5.2,1.6,-7.2,3,1.3,-6.6)),'2415':solve('2415',(4.3,1.65,-6.9,-3,1.2,-6.7)),'2416':solve('2416',(.5,1.7,-9.2,.2,1.4,-5.3))}
def rect(b,im,f,w,h,s=4284/1200): # f(u,v arrays)->x,h,d arrays
    u,v=np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h); X,H,D=f(u,v); P=np.stack([X,H,-D],-1).reshape(-1,3).astype(float); R=cv2.Rodrigues(b[3])[0]; c=P@R.T+b[4].T; ok=c[:,2]>.15; uv=(c[:,:2]/np.maximum(c[:,2:],.15))*b[1]+[600,800]; uv=(uv*s).reshape(h,w,2).astype(np.float32); uv[~ok.reshape(h,w)]=-9
    return cv2.remap(im,uv[...,0],uv[...,1],cv2.INTER_AREA if 0 else cv2.INTER_LINEAR,borderValue=(0,0,0))
if __name__=='__main__':
    C=cams()
    for n,b in C.items(): print(n,b[0].round(1),b[5].round(0),pos(b).round(2),'yaw pt',proj(b,[[3 if n=="2414" else -9,1.6,6.7]]).round())
    b=C['2414']; print('2414 opp base',[ground(b,p) for p in[(1060,1530),(960,1400),(812,1180),(700,1035),(620,950)]],'shop base',[ground(b,p) for p in[(75,1255),(203,1110),(375,985)]])
    b=C['2415']; print('2415 opp base',[ground(b,p) for p in[(60,1450),(130,1135),(320,1055),(440,885)]],'shop base',[ground(b,p) for p in[(1150,1390),(985,1145),(868,1070),(780,965)]])
    I={n:cv2.pyrDown(cv2.imread(f'new/{n}.png')) for n in('2414','2415')}; s=2142/1200
    O=[]
    for n in I:
        g=rect(C[n],I[n],lambda u,v:(-7+u*14,u*0,-8.4+(1-v)*3.4),1400,340,s*1.0); g=g
        w=rect(C[n],I[n],lambda u,v:(7-u*14,5-v*5.1,u*0-8.1),1400,510,s); a=rect(C[n],I[n],lambda u,v:(-7+u*14,5-v*5.1,u*0-5.3),1400,510,s); O+=[g,w,a]
    cv2.imwrite('new/planes.jpg',np.vstack(O))
