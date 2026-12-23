import cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
T='/home/user/hadtest/web/tex/'; G=4284/900
Q={'L1':('2420',(130,1050),(758,1050),(100,520),(776,500),(430,188),0),'L2':('2421',(180,945),(688,952),(157,500),(706,480),(420,253),0),
'D1':('2423',(183,1190),(772,1190),(160,520),(808,490),(490,158),0),'R3':('2424',(122,1040),(786,1117),(100,490),(830,500),(455,147),.02),
'R2':('2425',(85,988),(664,970),(62,500),(700,480),(375,177),-.01),'R1':('2426',(122,1068),(750,1066),(85,500),(795,490),(430,190),0),
'P2':('2427',(210,967),(684,974),(203,520),(697,520),(450,348),0),'W3':('2429',(80,1155),(837,1160),(52,450),(870,480),(480,117),0),
'W2':('2431',(160,1058),(790,1108),(155,500),(805,480),(490,237),.01),'P1':('2422',(270,845),(697,863),(270,480),(720,480),(500,270),0)}
W,H=720,960
def quad(k):
    n,bl,br,l,r,a,s=Q[k]; ln=lambda p,q,y:p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]); 
    yl=a[1]+s*(l[0]-a[0]); yr=a[1]+s*(r[0]-a[0]); return np.float32([(ln(bl,l,yl),yl),(ln(br,r,yr),yr),br,bl])
def warp(k):
    q=quad(k); h=1150 if k=='D1' else H; im=cv2.pyrDown(cv2.imread(f'new/{Q[k][0]}.png')); M=cv2.getPerspectiveTransform(q*G/2,np.float32([(0,0),(W,0),(W,h),(0,h)])); return cv2.warpPerspective(im,M,(W,h),flags=cv2.INTER_AREA),cv2.getPerspectiveTransform(q,np.float32([(0,0),(W,0),(W,h),(0,h)]))
def P(M,pts): return cv2.perspectiveTransform(np.float32([pts]),M)[0]
def poly(M,pts,sh,f=6): m=np.zeros(sh[:2],np.uint8); cv2.fillPoly(m,[P(M,pts).astype(np.int32)],255); return cv2.GaussianBlur(m,(0,0),f).astype(np.float32)[...,None]/255
bg=np.float32([34,29,30]); rng=np.random.default_rng(1)
def cloth(sh): return bg+cv2.GaussianBlur(rng.normal(0,1,sh[:2]).astype(np.float32),(0,0),1)[...,None]*4
def quiet(c,m,lo=26,hi=60): # keep the bright silver, let faint reflections sink into the cloth
    f=c.astype(np.float32); d=f.max(2)-cv2.GaussianBlur(cv2.medianBlur(c,41),(0,0),6).max(2); k=np.clip((d-lo)/(hi-lo),0,1); k=cv2.GaussianBlur(k,(0,0),.8)[...,None]; o=f*k+cloth(c.shape)*(1-k); return f*(1-m)+o*m
def one(k):
    c,M=warp(k); f=c.astype(np.float32)
    if k=='L1': f=quiet(c,poly(M,[(180,520),(205,430),(260,345),(340,285),(430,262),(530,285),(610,340),(670,420),(700,520),(697,940),(200,940)],c.shape),18,50); f=f*(1-(b:=poly(M,[(632,425),(700,412),(765,440),(765,607),(630,607)],c.shape,3))*0)
    if k=='R3':
        m=poly(M,[(185,480),(210,400),(280,300),(380,235),(460,226),(560,245),(660,310),(725,400),(745,500),(742,705),(180,690)],c.shape); f=quiet(c,m,24,56)
        for p in([(415,520),(410,440),(440,405),(480,400),(482,480),(450,500),(455,580),(475,590),(480,600),(415,600)],[(480,475),(520,425),(530,440),(590,440),(588,650),(480,600)],[(612,440),(690,480),(688,590),(745,600),(740,690),(612,690)]):
            u=poly(M,p,c.shape,3); f=f*(1-u)+cloth(c.shape)*u
        u=poly(M,[(300,770),(740,770),(722,995),(400,975),(260,965),(345,960)],c.shape,8); f=f*(1-u)+cloth(c.shape)*u; u=poly(M,[(200,740),(740,765),(740,775),(400,960),(345,960),(330,930),(290,930),(270,950),(198,945)],c.shape,8); f=f*(1-u)+cloth(c.shape)*u
    if k=='D1': f=f*(1-(u:=poly(M,[(495,330),(500,430),(530,430),(520,480),(505,480),(505,700),(700,690),(700,440),(640,330)],c.shape,8)))+np.minimum(f,60)*u*0+quiet(c,u*0+1,30,60)*u
    if k=='W3':
        r=f[:,::-1].copy(); u=poly(M,[(465,935),(700,935),(720,700),(790,640),(905,640),(905,1210),(465,1210)],c.shape,5); g=P(M,[(465,935)])[0]; f=f*(1-u)+r*u
    if k=='P1':
        r=f[:,::-1].copy(); x=int(P(M,[(372,500)])[0,0]); u=np.clip((x-np.arange(W))/14,0,1)[None,:,None]; full=f.copy(); f=f*(1-u)+r*u
        inn=poly(M,[(311,806)]+[(490+185*np.cos(t),500-182*np.sin(t)) for t in np.linspace(np.pi,0,40)]+[(660,822)],c.shape,3); keep=poly(M,[(322,628),(322,608),(400,608),(400,560),(447,560),(450,600),(474,600),(474,566),(526,566),(530,600),(555,555),(643,555),(643,632),(660,640),(660,650),(311,640),(311,628)],c.shape,2); keep=np.maximum(keep,poly(M,[(311,640),(590,640),(590,815),(311,806)],c.shape,4))
        cl=cloth(c.shape); f=f*(1-inn)+(full*keep+cl*(1-keep))*inn; bot=poly(M,[(311,790),(660,800),(660,826),(311,812)],c.shape,2)*0; f=f*(1-bot)+full*bot
    lit=k not in('L1','R3','P1'); g=1.12 if lit else 1.2; f=np.clip(f*g+2,0,255); f=np.clip(f*1.25-cv2.GaussianBlur(f,(0,0),1.6)*.25,0,255).astype(np.uint8); cv2.imwrite(T+k+'.jpg',f,[1,84]); return cv2.resize(f,(330,440))
def flat(n,q,wh): i=cv2.imread(f'new/{n}.png'); return cv2.warpPerspective(cv2.pyrDown(i),cv2.getPerspectiveTransform(np.float32(q)*G/2,np.float32([(0,0),(wh[0],0),wh,(0,wh[1])])),wh,flags=cv2.INTER_AREA)
def ext(q,u0,u1,v0,v1): M=cv2.getPerspectiveTransform(np.float32([(0,0),(1,0),(1,1),(0,1)]),np.float32(q)); return P(M,[(u0,v0),(u1,v0),(u1,v1),(u0,v1)])
pl=cv2.imread(T+'plaster.jpg').reshape(-1,3).mean(0)
def relief(n,q,u0,u1,v0,v1,out):
    w=620; h=int(w*(v1-v0)*.74/((u1-u0)*.46)); c=flat(n,ext(q,u0,u1,v0,v1),(w,h)).astype(np.float32); uu,vv=np.meshgrid(np.linspace(u0,u1,w),np.linspace(v0,v1,h)); ins=((uu>-.02)&(uu<1.02)&(vv<1.02)&(vv>-.02)).astype(np.float32)
    wall=np.median(c[(uu<-.06)|(vv<-.1)],0); lo=cv2.GaussianBlur(np.where(ins[...,None]>0,wall,c),(0,0),70); c=c*(wall/lo)*(pl/wall); gy=c.mean(2,keepdims=True)*pl/pl.mean(); c=np.where(ins[...,None]>0,(c*.6+gy*.4)*1.07,c); a=np.minimum.reduce([(uu-u0)/.14,(u1-uu)/.14,(vv-v0)/.12,(v1-vv)/.08]).clip(0,1); a=a*a*(3-2*a)
    cv2.imwrite(T+out,np.clip(c,0,255).astype(np.uint8),[1,85]); cv2.imwrite(T+out.replace('.jpg','_a.png'),cv2.resize((a*255).astype(np.uint8),(155,h//4))); print(out,w,h); return cv2.resize((c*a[...,None]+pl*(1-a[...,None])).clip(0,255).astype(np.uint8),(330,440))
with ThreadPoolExecutor(4) as e: R=list(e.map(one,Q))
R.append(relief('2417',[(180,376),(592,378),(550,1005),(181,988)],-.24,1.3,-.55,1.12,'rel1.jpg')); R.append(relief('2418',[(331,390),(701,390),(681,946),(342,944)],-.25,1.22,-.6,1.12,'rel2.jpg'))
c=flat('2428',[(306,281),(632,290),(594,860),(302,843)],(840,1480)); c=np.clip(c.astype(np.float32)*1.15,0,255).astype(np.uint8); cv2.imwrite(T+'text.jpg',c,[1,82]); R.append(cv2.resize(c,(330,440)))
s=.75; X=lambda q:[(x*s,y*s) for x,y in q]
for o,q,wh,g in(('notice',[(107,626),(222,627),(221,712),(108,710)],(560,410),1.6),('blue',[(456,496),(539,496),(539,1137),(455,1137)],(230,1740),1.1),('chestf',[(549,1141),(886,1146),(881,1298),(548,1294)],(900,410),1.15),('ac',[(690,388),(1106,398),(1104,530),(686,543)],(900,290),1.2),('hamsa',[(57,614),(108,614),(108,702),(57,702)],(200,345),1.5)):
    c=flat('2434',X(q),wh); c=np.clip(c.astype(np.float32)*g,0,255).astype(np.uint8); cv2.imwrite(T+o+'.jpg',c,[1,84])
    if o=='hamsa':
        m=np.zeros(c.shape[:2],np.uint8); cv2.fillPoly(m,[np.int32([((x-1650)*200/330,(y-880)*345/440) for x,y in[(1745,995),(1850,1000),(1872,1060),(1875,1120),(1930,1100),(1970,1135),(1945,1190),(1910,1290),(1800,1310),(1710,1290),(1680,1200),(1652,1145),(1670,1110),(1695,1115),(1690,1050),(1710,1005)]])],255); cv2.imwrite(T+'hamsa.png',np.dstack([c,cv2.GaussianBlur(m,(0,0),1.5)])); import os; os.remove(T+'hamsa.jpg')
    R.append(cv2.resize(c,(330,440)))
while len(R)%6: R.append(R[-1]*0)
cv2.imwrite('new/chk.jpg',np.vstack([np.hstack(R[i:i+6]) for i in range(0,len(R),6)]))
