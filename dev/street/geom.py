# every surface of the left side of the street, as grids of plan points (x,h,d) measured from the solved cameras
import numpy as np
from math import pi
P={}
def patch(name,f,nu,nv,W,H,**o):  # f(u,v): u left->right as seen, v top->bottom ; W,H texture pixels
    u,v=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1)); g=np.array([[f(a,b) for a,b in zip(r,s)] for r,s in zip(u,v)],float); P[name]=dict(g=g,f=f,W=W,H=H,**o)
lerp=lambda a,b,t:a+(b-a)*t
def quad(name,tl,tr,br,bl,ppm=300,n=(1,1),**o):
    tl,tr,br,bl=map(np.array,(tl,tr,br,bl)); W=np.linalg.norm(tr-tl); H=np.linalg.norm(bl-tl)
    patch(name,lambda u,v:lerp(lerp(tl,tr,u),lerp(bl,br,u),v),n[0],n[1],int(W*ppm),int(H*ppm),**o)
G=-.14
import json; _c=json.load(open('ground.json'))
def gr(x,d):  # the paving: rises towards the blue wall, and meets the tour's street (h -.04) at the neighbour's door
    x=max(x,-22); r=_c[0]+_c[1]*x+_c[2]*d+_c[3]*x*d+_c[4]*d*d+_c[5]*x*x; t=min(1,max(0,(x+5.2)/2.6)); t=t*t*(3-2*t); return r*(1-t)-.04*t
XW=-6.79; DF=-5.3; HT=7.2
# ---- front wall up to the neighbour's door and past it
quad('front',(XW,HT,DF),(-2.3,HT,DF),(-2.3,G,DF),(XW,G,DF),330,(12,14),fr='b')
# neighbour's door: recess and the open leaf
DX0,DX1,DS,DR=-3.74,-2.42,1.95,.68
def arch(u,x0,x1,s,r):
    x=lerp(x0,x1,u); c=(x0+x1)/2; w=(x1-x0)/2; return s+r*max(0,1-((x-c)/w)**2)**.5
patch('leaf',lambda u,v:(lerp(-4.36,-3.74,u),lerp(-.06+ (2.02+.62*max(0,1-(1-u)**2)**.5)*1,-.08,v),lerp(-5.45,-5.33,u)),14,2,300,1100,fr='b',two=1)
# ---- window wall
quad('window',(XW,HT,-1.85),(XW,HT,DF),(XW,G,DF),(XW,G,-1.85),480,(12,20),fr='bcp')
WD0,WD1,WS,WT,WB=-2.77,-4.52,1.95,2.82,1.04
patch('inside',lambda u,v:(XW+.13,lerp(2.95,.98,v),lerp(-2.6,-4.68,u)),1,1,1300,1230,fr='c')
# the shade over the window: a slatted flare and an orange face
def ring(r0,r1,x0,x1,a0,a1,sy=1):
    def f(u,v):
        a=lerp(a0,a1,u); r=lerp(r0,r1,v); x=lerp(x0,x1,v); return (x,WS+r*np.sin(a)*sy,-3.645-r*np.cos(a)*-1*-1) if 0 else (x,WS+r*np.sin(a),-3.645+r*np.cos(a))
    return f
patch('slats',ring(.885,1.08,XW-.01,XW-.28,-.1,2.3),30,2,1100,190,fr='bc',two=1)
patch('shade',ring(1.08,1.33,XW-.28,XW-.26,-.3,2.0),30,1,1100,150,fr='bc',two=1)
patch('sheet',lambda u,v:(XW-.27+.18*v*u, lerp(lerp(2.98,2.86,u),lerp(2.55,1.86,u**.8),v), lerp(-3.72,-4.62,u)+.05*np.sin(v*pi)),12,6,480,480,fr='bc',two=1)
# the framed sign and the number post
quad('psalm',(XW-.03,2.21,-4.63),(XW-.03,2.21,-5.24),(XW-.03,1.26,-5.24),(XW-.03,1.26,-4.63),900,fr='bc')
quad('postW',(-6.93,.86,-4.93),(-6.93,.86,-5.17),(-6.93,-.1,-5.17),(-6.93,-.1,-4.93),700,fr='bcp')
quad('postS',(-6.93,.86,-5.17),(-6.80,.80,-5.17),(-6.80,-.1,-5.17),(-6.93,-.1,-5.17),500,fr='be')
quad('postN',(-6.80,.80,-4.93),(-6.93,.86,-4.93),(-6.93,-.1,-4.93),(-6.80,-.1,-4.93),400,fr='bcp')
quad('postT',(-6.80,.92,-4.93),(-6.80,.92,-5.17),(-6.93,.86,-5.17),(-6.93,.86,-4.93),500,fr='bcp')
# ---- the bench: half-round slab, its rounded edge, and the stones it stands on
BC=(-6.869,-3.524); BR=1.345; BH=.435
patch('bench',lambda u,v:(lerp(-8.21,-6.78,u),BH,lerp(-2.17,-4.88,v)),1,1,1030,1950,fr='p',disc=1)
ang=lambda u:lerp(pi/2+.06,-pi/2-.06,u)
def rim(u,v):  # rounded lip
    t=v; r=BR-.035+.035*np.sin(min(1,t*1.6)*pi/2); h=BH-.03*(1-np.cos(min(1,t*1.6)*pi/2))-max(0,t-.625)/.375*.032; a=ang(u); return (BC[0]-r*np.cos(a),h,BC[1]+r*np.sin(a))
patch('rim',rim,72,8,2600,90,fr='pbc')
patch('base',lambda u,v:(BC[0]-(BR-.115)*np.cos(ang(u)),lerp(BH-.062,gr(BC[0]-BR*np.cos(ang(u)),BC[1]+BR*np.sin(ang(u)))-.02,v),BC[1]+(BR-.115)*np.sin(ang(u))),60,3,2600,300,fr='bpc')
# ---- the paved floor
patch('floor',lambda u,v:(lambda x,d:(x,gr(x,d),d))(lerp(-14.2,-2.3,u),lerp(-1.85,-8.5,v)),40,20,2856,1596,fr='bec')
# ---- the arch and the blue wall in it
md=lambda x:-1.98-(-7.75-x)*.108     # plane of the blue wall
ad=lambda x:-2.33-(-7.75-x)*.07      # face of the arch
patch('mural',lambda u,v:(lerp(-14.0,-7.2,u),lerp(4.0,-.05,v),md(lerp(-14.0,-7.2,u))),8,6,2040,1215,fr='bc')
patch('ledge',lambda u,v:(lerp(-13.6,-7.6,u),.43 if v<.5 else gr(lerp(-13.6,-7.6,u),-2.2)-.02,md(lerp(-13.6,-7.6,u))-(0 if v<.25 else .10)),4,4,1800,170,fr='bc')
AC,AW,AB=-10.62,3.02,1.1; AL=AC-AW*1.09
def ah(x): return float(np.interp(abs(x-AC)/(1.09 if x<AC else 1),[0,.35,.7,1.1,1.6,2.0,2.3,2.6,2.85,2.95,3.02],[3.6,3.56,3.46,3.27,2.95,2.63,2.32,1.95,1.55,1.33,1.1]))
def aarch(t):    # t 0..1 along the opening, left foot to right foot
    a=pi*(1-t); x=AC+AW*np.cos(a)*(1.09 if a>pi/2 else 1); return x,(ah(x))
def outer(x,h): return x,h
# wall over the arch: columns of the wall, bottom edge follows the opening
patch('archF',lambda u,v:(lerp(-14.3,-7.6,u),lerp(HT,G,v),ad(lerp(-14.3,-7.6,u))),2,2,2000,2190,fr='cb')
quad('pierR',(AC+AW,HT,ad(AC+AW)),(-7.35,HT,ad(-7.35)-.02),(-7.35,G,ad(-7.35)-.02),(AC+AW,G,ad(AC+AW)),330,(2,12),fr='bc')
patch('soffit',lambda u,v:(lambda q:(q[0],q[1],lerp(ad(q[0]),md(q[0])+.02,v)))(aarch(u) if .0<u<1 else ((AL if u==0 else AC+AW),AB)),64,1,1700,110,fr='bc')
for s,x in (('jambR',AC+AW),('jambL',AL)): quad(s,(x,AB,md(x)),(x,AB,ad(x)),(x,G,ad(x)),(x,G,md(x)),300,fr='bc')
# dark corner behind the vine
quad('nook',(-7.35,HT,-2.3),(XW,HT,-1.9),(XW,G,-1.9),(-7.35,G,-2.3),250,(1,6),fr='bc')
# ---- round things
def cyl(name,a,b,r0,r1,W,H,nu=24,nv=6,wob=0,start=0,**o):  # axis a (top) -> b (bottom)
    a,b=np.array(a,float),np.array(b,float); ax=(b-a)/np.linalg.norm(b-a); e=np.cross(ax,[0,0,1.]); e=e/np.linalg.norm(e); g=np.cross(ax,e); rg=np.random.default_rng(abs(hash(name))%999 if 0 else sum(map(ord,name))); ph=rg.uniform(0,6.28,4)
    def f(u,v):
        t=start+2*pi*u; w=1+wob*(np.sin(2*t+ph[0])*.5+np.sin(3*t+ph[1]+v*3)*.4+np.sin(v*7+ph[2])*.35); r=lerp(r0,r1,v)*w; return tuple(a+(b-a)*v+(e*np.cos(t)+g*np.sin(t))*r)
    patch(name,f,nu,nv,W,H,**o); P[name]['ring']=1; return f
def cap(name,ring,W,fr,lift=0,tilt=None):
    c=np.mean([ring(i/24,0) for i in range(24)],0)
    def f(u,v):
        p=np.array(ring(u,0)); q=lerp(c,p,1-v); q=q+np.array([0,lift*(v),0]); return tuple(q)
    patch(name,f,24,4,W,W//3,fr=fr); P[name]['ring']=1
s=cyl('stool',(-8.08,.58,-4.985),(-8.08,-.03,-4.985),.255,.275,1300,480,28,5,.012,fr='b'); cap('stoolT',s,900,'bp',.03)
s=cyl('log1',(-7.14,1.18,-2.95),(-7.11,.45,-3.06),.10,.13,560,460,18,8,.07,fr='p'); cap('log1T',s,300,'cb')
s=cyl('log2',(-7.29,1.18,-2.80),(-7.50,.45,-2.76),.125,.15,620,500,18,8,.10,fr='p'); cap('log2T',s,300,'cb')
s=cyl('log3',(-7.44,1.0,-2.66),(-7.72,.62,-2.62),.12,.15,620,430,18,8,.12,fr='p'); cap('log3T',s,300,'cb')
s=cyl('log4',(-7.62,1.12,-2.50),(-7.78,.40,-2.64),.16,.21,760,500,20,8,.10,fr='p'); cap('log4T',s,300,'cb')
s=cyl('log5',(-7.76,.93,-2.30),(-8.04,.08,-2.42),.10,.12,520,640,18,8,.10,fr='b'); cap('log5T',s,260,'cb')
s=cyl('rock',(-8.18,.37,-2.29),(-8.21,.06,-2.31),.10,.16,420,260,12,4,.16,fr='b'); cap('rockT',s,260,'b',.05)
s=cyl('bin',(-9.88,.92,-2.70),(-9.88,.03,-2.70),.285,.265,1300,620,30,3,fr='b'); 
s=cyl('binR',(-9.88,1.10,-2.70),(-9.88,.90,-2.70),.36,.29,1300,150,30,2,fr='b'); cap('binT',s,700,'b',.02)

# ---- across the street
od=lambda x:-8.36-(-8-x)*.012 if x>-9.3 else -8.36
quad('oppA',(-5.7,HT,-8.32),(-9.1,HT,-8.37),(-9.1,-.2,-8.37),(-5.7,-.2,-8.32),260,(4,2),fr='eb')
RC,RW,RS,RT=-10.8,1.7,2.3,3.85
def ra(t): a=pi*(1-t); return RC-RW*np.cos(a),RS+(RT-RS)*np.sin(a)
quad('oppB',(-9.1,HT,-8.37),(-12.5,HT,-8.2),(-12.5,-.2,-8.2),(-9.1,-.2,-8.37),260,fr='e')
patch('oppC',lambda u,v:(lerp(-12.5,-26,u),lerp(HT,-.1,v),lerp(-8.2,-7.45,u)),8,2,2300,1240,fr='e')
patch('red',lambda u,v:(lerp(-9.0,-12.7,u),lerp(3.95,-.12,v),-9.2),1,1,1300,1430,fr='e')
patch('redS',lambda u,v:(lambda q:(q[0],q[1],lerp(lerp(-8.36,-8.18,(q[0]+9.1)/-3.4),-9.2,v)))(ra(u)),40,1,1500,240,fr='e')
quad('redL',(-9.1,RS,-8.37),(-9.1,RS,-9.2),(-9.1,-.1,-9.2),(-9.1,-.1,-8.37),300,fr='e'); quad('redR',(-12.5,RS,-9.2),(-12.5,RS,-8.2),(-12.5,-.1,-8.2),(-12.5,-.1,-9.2),300,fr='e')
def seat(name,x0,x1,s):  # stone seat with a rounded corner towards the door
    pts=[]; q=.22; d0,d1=-9.2,-8.42
    if s>0: line=[(x0,d1),(x1+q,d1)]+[(x1+q-q*np.sin(t),d1-q+q*np.cos(t)) for t in np.linspace(0,pi/2,7)]+[(x1,d0)]
    else: line=[(x0,d0)]+[(x0-q+q*np.cos(t) if 0 else x0-0+0-(q-q*np.cos(t)),d1-q+q*np.sin(t)) for t in np.linspace(0,pi/2,7)]+[(x1,d1)]
    line=np.array(line); L=np.r_[0,np.cumsum(np.hypot(*np.diff(line,axis=0).T))]; 
    def f(u,v): t=u*L[-1]; return (np.interp(t,L,line[:,0]),lerp(.72,-.08,v),np.interp(t,L,line[:,1]))
    patch(name,f,24,1,int(L[-1]*330),270,fr='e')
    patch(name+'T',lambda u,v:(f(u,0)[0],.72,lerp(-9.2,f(u,0)[2],v)),24,1,int(L[-1]*330),260,fr='e')
seat('seatA',-9.1,-9.98,1); seat('seatB',-11.72,-12.5,-1)
# ---- the lane to the square
ndp=lambda x:float(np.interp(-x,[14.3,16.5,26],[-2.79,-3.27,-3.27]))
patch('laneN',lambda u,v:(lerp(-26,-14.3,u),lerp(HT,0,v),ndp(lerp(-26,-14.3,u))),24,2,2300,1420,fr='e')
patch('floor2',lambda u,v:(lambda x,d:(x,gr(x,d),d))(lerp(-30,-14.2,u),lerp(-2.6,-8.6,v)),24,6,1900,720,fr='e')
patch('far',lambda u,v:(-30,lerp(13.5,-.2,v),lerp(-17,5.5,u)),1,1,1800,1096,fr='e')
s=cyl('stool2',(-9.98,.66,-4.93),(-9.98,.02,-4.93),.25,.25,700,300,20,4,.03,fr='b'); cap('stool2T',s,500,'b',.03)
