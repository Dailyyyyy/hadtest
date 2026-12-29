# surfaces measured on the plan (x, d) with heights h. Every one gets its own picture, painted from the frames (paint.py)
import numpy as np, mapbox_earcut as ec
from math import pi
P={}; ZONE=['']; lerp=lambda a,b,t:a+(b-a)*t
fn=lambda v:v if callable(v) else (lambda *a:v)
def patch(name,f,us,vs,W,H,**o):  # f(u,v)->(x,h,d); us, vs: how many steps, or the steps themselves
    us=np.linspace(0,1,us+1) if np.isscalar(us) else np.array(us); vs=np.linspace(0,1,vs+1) if np.isscalar(vs) else np.array(vs)
    V=np.array([[f(u,v) for u in us] for v in vs],float).reshape(-1,3); T=np.array([[(u,v) for u in us] for v in vs],float).reshape(-1,2); n,m=len(vs),len(us); i=np.arange(n*m).reshape(n,m); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel()
    P[name]=dict(V=V,T=T,F=np.r_[np.c_[a,b,c],np.c_[a,c,d]],f=f,W=max(16,int(W)),H=max(16,int(H)),zone=ZONE[0],**o); return P[name]
def wall(name,pts,h0,h1,ppm=140,holes=(),nv=1,**o):  # pts along the plan; h0,h1 numbers or functions of x,d; holes: polygons in (metres along, h)
    pts=np.array(pts,float); L=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]; S=L[-1]; at=lambda s:(np.interp(s,L,pts[:,0]),np.interp(s,L,pts[:,1])); lo,hi=fn(h0),fn(h1)
    ts=np.linspace(0,S,60); m0=min(lo(*at(s)) for s in ts); m1=max(hi(*at(s)) for s in ts)
    us=np.unique(np.r_[L/S,np.linspace(0,1,max(2,int(S/(o.pop('du',2 if (callable(h0) or callable(h1)) else 99)))+1))])
    def f(u,v): x,d=at(u*S); return (x,m1+(m0-m1)*v,d)
    def fr(u,v): x,d=at(u*S); return (x,lerp(hi(x,d),lo(x,d),v),d)
    p=patch(name,f,us,nv,S*ppm,(m1-m0)*ppm,**o)
    if holes or callable(h0) or callable(h1):
        import shapely.geometry as sg, shapely.ops
        top=[(u*S,hi(*at(u*S))) for u in us]; bot=[(u*S,lo(*at(u*S))) for u in us]; A=sg.Polygon(top+bot[::-1])
        for h in holes: A=A.difference(sg.Polygon(h).buffer(0))
        V=[];T=[];F=[]
        for a,b in zip(L[:-1],L[1:]):  # one piece for each straight run
            for g in getattr(A.intersection(sg.box(a,m0-1,b,m1+1)),'geoms',[A.intersection(sg.box(a,m0-1,b,m1+1))]):
                if g.geom_type!='Polygon' or g.area<1e-4: continue
                rings=[list(g.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in g.interiors]; q=np.array(sum(rings,[]),float); e=np.cumsum([len(r) for r in rings]).astype(np.uint32); t=ec.triangulate_float64(q,e).reshape(-1,3); F.append(t+sum(map(len,V))); V.append(np.array([(at(s)[0],h,at(s)[1]) for s,h in q])); T.append(np.array([(s/S,(m1-h)/(m1-m0)) for s,h in q]))
        p['V']=np.vstack(V);p['T']=np.vstack(T);p['F']=np.vstack(F)
    p['wall']=(pts,L); return p
def ground(name,poly,h,ppm=150,step=1.0,**o):  # a floor: poly on the plan, h(x,d)
    import shapely.geometry as sg
    q=np.array(poly,float); x0,d0=q.min(0); x1,d1=q.max(0); f=lambda u,v:(lambda x,d:(x,h(x,d),d))(lerp(x0,x1,u),lerp(d1,d0,v)); p=patch(name,f,1,1,(x1-x0)*ppm,(d1-d0)*ppm,floor=1,**o); A=sg.Polygon(q).buffer(0); V=[];T=[];F=[];n=0
    xs=np.linspace(x0,x1,max(1,int(np.ceil((x1-x0)/step)))+1); ds=np.linspace(d0,d1,max(1,int(np.ceil((d1-d0)/step)))+1)
    for a,b in zip(xs[:-1],xs[1:]):
        for c,e in zip(ds[:-1],ds[1:]):
            I=A.intersection(sg.box(a,c,b,e))
            for g in getattr(I,'geoms',[I]):
                if g.geom_type!='Polygon' or g.area<1e-5: continue
                r=np.array(g.exterior.coords)[:-1]; t=ec.triangulate_float64(r,np.array([len(r)],np.uint32)).reshape(-1,3); F.append(t+n); n+=len(r); V+= [(x,h(x,d),d) for x,d in r]; T+=[((x-x0)/(x1-x0),(d1-d)/(d1-d0)) for x,d in r]
    p['V']=np.array(V);p['T']=np.array(T);p['F']=np.vstack(F); p['poly']=q; return p
def cyl(name,x,d,h1,h0,r1,r0=None,ppm=170,prof=None,nu=18,nv=1,**o):  # a round thing; prof: [(v, radius)]
    r0=r1 if r0 is None else r0; pv=np.array(prof if prof is not None else [(0,r1),(1,r0)]); vs=pv[:,0]; x_=fn(x) if callable(x) else (lambda h:x); d_=fn(d) if callable(d) else (lambda h:d)
    def f(u,v): R=np.interp(v,vs,pv[:,1]); h=lerp(h1,h0,v); return (x_(h)+R*np.cos(2*pi*u),h,d_(h)+R*np.sin(2*pi*u))
    return patch(name,f,nu,vs,2*pi*pv[:,1].mean()*ppm,(h1-h0)*ppm,ring=1,**o)
def arch(c,w,spring,rise,base,n=14): return [(c-w/2,base)]+[(c-w/2*np.cos(t),spring+rise*np.sin(t)) for t in np.linspace(0,pi,n)]+[(c+w/2,base)]
def box(name,x0,x1,d0,d1,h0,h1,ppm=150,top=True,**o):
    wall(name,[(x0,d0),(x1,d0),(x1,d1),(x0,d1),(x0,d0)],h0,h1,ppm,**o)
    if top: ground(name+'T',[(x0,d0),(x1,d0),(x1,d1),(x0,d1)],lambda x,d:h1,ppm,9,**{k:v for k,v in o.items() if k!='nv'})
