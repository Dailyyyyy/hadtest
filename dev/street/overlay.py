from geo import *; from geom import P; import sys
def over(n,h=1000,only=None):
    I=img(n).copy(); s=h/I.shape[0]; I=cv2.resize(I,None,fx=s,fy=s)
    rg=np.random.default_rng(3)
    for k_,p in P.items():
        c=tuple(int(x) for x in rg.integers(60,255,3)); 
        if only and not any(k_.startswith(o) for o in only): continue
        q,z=proj(n,p['g'].reshape(-1,3)); q=(q*s).reshape(p['g'].shape[:2]+(2,)); z=z.reshape(q.shape[:2])
        for L,Z in [(q[0],z[0]),(q[-1],z[-1]),(q[:,0],z[:,0]),(q[:,-1],z[:,-1])]:
            for a,b,za,zb in zip(L[:-1],L[1:],Z[:-1],Z[1:]):
                if za>.1 and zb>.1 and abs(a).max()<6000 and abs(b).max()<6000: cv2.line(I,tuple(a.astype(int)),tuple(b.astype(int)),c,2)
        m=q[z>.1]
        if len(m): m=m.mean(0); cv2.putText(I,k_,tuple(m.astype(int)),0,.5,c,1)
    return I
if __name__=='__main__':
    cv2.imwrite('o1.jpg',np.hstack([over(n) for n in ['p3','p4']])); cv2.imwrite('o2.jpg',np.hstack([over(n) for n in ['b070','b081','c014','c026']])); cv2.imwrite('o3.jpg',np.hstack([over(n) for n in ['b110','b126','b050','c001']]))
