import cv2,numpy as np
from PIL import Image
import pillow_heif,glob; pillow_heif.register_heif_opener()
S=4284/1200
def f35(n):
    e=Image.open(glob.glob(f'/root/.claude/uploads/*/*IMG_{n}.HEIC')[0]).getexif().get_ifd(0x8769); return e.get(41989)
A,B,P1,P2,P3,P4,V1,V2,N,K,HT,HB=(-.9,0),(.593,0),(1.04,1.883),(1.527,1.883),(1.527,1.183),(1.04,1.183),(1.01,.307),(1.45,.307),(.76,1.533),(-.113,2.673),(-1.927,2.26),(-1.307,1.6)
PT={'2416':[(K,(518,398)),(P1,(878,597)),(P2,(1046,597)),(P3,(1036,788)),(P4,(874,788)),(V1,(862,1026)),(V2,(1006,1024)),(N,(773,695)),(HT,(38,540)),(HB,(197,688))],
'2415':[(P1,(1032,640)),(P2,(1137,622)),(P3,(1137,888)),(P4,(1030,862)),(V1,(1042,1152)),(V2,(1120,1205)),(N,(990,755)),(A,(868,1070)),(B,(985,1145))],
'2414':[(P1,(305,775)),(P2,(326,772)),(P3,(326,862)),(P4,(308,868)),(V1,(305,1000)),(V2,(325,990)),(N,(293,828)),(HT,(126,700)),(A,(203,1110)),(B,(287,1080))]}
C={}
def solve(n,f=None):
    p=PT[n]; w=np.float32([(x,h,5.3) for (x,h),_ in p]); q=np.float32([b for _,b in p]) # world: x,h,z=-d
    best=None
    for ff in ([f] if f else np.arange(900,1400,20)):
        Kk=np.float32([[ff,0,600],[0,ff,800],[0,0,1]])
        try: ok,r,t=cv2.solvePnP(w,q,Kk,None,flags=cv2.SOLVEPNP_IPPE)
        except cv2.error as e: continue
        ok,r,t=cv2.solvePnP(w,q,Kk,None,r,t,True); e=np.linalg.norm(cv2.projectPoints(w,r,t,Kk,None)[0][:,0]-q,axis=1)
        if best is None or e.mean()<best[0]: best=(e.mean(),ff,Kk,r,t,e)
    return best
def pos(b): R=cv2.Rodrigues(b[3])[0]; c=-R.T@b[4]; return c[:,0]*[1,1,-1]
def proj(b,P): return cv2.projectPoints(np.float32(P).reshape(-1,1,3),b[3],b[4],b[2],None)[0][:,0]
def ground(b,uv,h=0):
    R=cv2.Rodrigues(b[3])[0]; c=(-R.T@b[4])[:,0]; d=R.T@np.linalg.inv(b[2])@np.array([*uv,1]); k=(h-c[1])/d[1]; p=c+k*d; return round(p[0],2),round(-p[2],2)
def plane(b,uv,D):
    R=cv2.Rodrigues(b[3])[0]; c=(-R.T@b[4])[:,0]; d=R.T@np.linalg.inv(b[2])@np.array([*uv,1]); k=(-D-c[2])/d[2]; p=c+k*d; return round(p[0],2),round(p[1],2)
if __name__=='__main__':
    for n in PT:
        ff=f35(n)*2000/43.27; b=solve(n,ff); b2=solve(n); print(n,'35mm',f35(n),ff,'err',b[0].round(2),b[5].round(0),'pos',pos(b).round(2),'| free f',b2[1],b2[0].round(2),pos(b2).round(2))
    b=solve('2414',f35('2414')*2000/43.27); print('2414 opp base',[ground(b,p) for p in[(1060,1530),(960,1400),(812,1180),(700,1035),(620,950)]])
    b=solve('2415',f35('2415')*2000/43.27); print('2415 opp base',[ground(b,p) for p in[(60,1450),(130,1135),(320,1055),(440,885)]])
