# every frame used for the pictures, made again from the frames filmed just before and after it: twice the size, less blur and fewer compression marks
import cv2,sys,glob,os,numpy as np,time
from multiprocessing import Pool
cv2.setNumThreads(1); U=os.environ.get('VIDEOS','videos')+'/'  # the folder with the street videos
G=lambda a:cv2.cvtColor(a,cv2.COLOR_BGR2GRAY)
def sharp(a): return cv2.Laplacian(cv2.resize(G(a),None,fx=.5,fy=.5,interpolation=3),cv2.CV_32F).var()
def fuse(A,r,K=2):
    ref=A[r]; h,w=ref.shape[:2]; g0=G(ref); dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_ULTRAFAST); dis.setFinestScale(0)
    yy,xx=np.mgrid[0:h*K,0:w*K].astype('f'); bx=(xx+.5)/K-.5; by=(yy+.5)/K-.5
    base=cv2.remap(ref,bx,by,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE).astype('f'); S0=sharp(ref); acc=base.copy()*1.0; W=np.ones((h*K,w*K),'f'); lo=cv2.GaussianBlur(base,(0,0),K*1.0)
    for i,a in enumerate(A):
        if i==r: continue
        q=min(1.5,(sharp(a)/S0)**.7)
        if q<.25: continue
        f=dis.calc(g0,G(a),None); fb=dis.calc(G(a),g0,None); xs,ys=np.meshgrid(np.arange(w,dtype='f'),np.arange(h,dtype='f')); b=cv2.remap(fb,xs+f[...,0],ys+f[...,1],cv2.INTER_LINEAR); e=np.hypot(f[...,0]+b[...,0],f[...,1]+b[...,1])
        F=cv2.resize(cv2.GaussianBlur(f,(0,0),1.0),(w*K,h*K),interpolation=cv2.INTER_LINEAR); c=cv2.resize(np.exp(-(e/.5)**2).astype('f'),(w*K,h*K))
        t=cv2.remap(a,bx+F[...,0],by+F[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0)).astype('f'); d=np.abs(cv2.GaussianBlur(t,(0,0),K*1.0)-lo).max(-1); m=q*c*np.exp(-(d/9)**2); acc+=t*m[...,None]; W+=m
    o=acc/W[...,None]
    n=np.clip(W-1,0,6)/6; s1=o-cv2.GaussianBlur(o,(0,0),K*.75); s2=o-cv2.GaussianBlur(o,(0,0),K*1.6); k=(.35+.9*n)[...,None]; lim=26; d=np.clip(s1*k*1.1+s2*k*.55,-lim,lim); return np.clip(o+d,0,255).astype(np.uint8),float(W.mean())
V=dict(a=3238,b=3239,e=3246,f=3247,g=3248,h=3249,i=3250,j=3251,k=3252)
def index(g):  # which frame of its video each picture is
    c=cv2.VideoCapture(sorted(glob.glob(U+f'*IMG_{V[g]}.mp4'))[0]); T=[]
    while True:
        ok,a=c.read()
        if not ok: break
        T.append(cv2.resize(G(a),(72,128),interpolation=3))
    T=np.array(T).astype('i2'); o={}
    for f in sorted(glob.glob(f'img/{g}[0-9]*.jpg')):
        q=cv2.resize(cv2.imread(f,0),(72,128),interpolation=3).astype('i2'); e=np.abs(T-q).mean((1,2)); o[os.path.basename(f)[:-4]]=(int(e.argmin()),float(e.min()))
    return o
def work(job):
    g,A,B,R=job; want=sorted((v,n) for n,(v,_) in IDX.items() if n[0]==g and A<=v<B and not os.path.exists(f'img2/{n}.jpg')); L=[]
    if not want: return
    c=cv2.VideoCapture(sorted(glob.glob(U+f'*IMG_{V[g]}.mp4'))[0]); s=max(0,want[0][0]-R); i=0
    while i<s: c.grab(); i+=1
    buf=[]
    for v,n in want:
        while not buf or buf[-1][0]<v+R:
            ok,a=c.read()
            if not ok: break
            buf.append((i,a)); i+=1
        buf=[b for b in buf if b[0]>=v-R]; K=[b for b in buf if b[0]<=v+R]; o,m=fuse([b[1] for b in K],[b[0] for b in K].index(v)); cv2.imwrite(f'img2/{n}.jpg',o,[1,92]); L.append(m)
    print(g,A,len(want),round(float(np.mean(L)),1),flush=True)
if __name__=='__main__':
    import json; os.makedirs('img2',exist_ok=True); t=time.time()
    if not os.path.exists('idx.json'):
        with Pool(4) as o: json.dump({k:v for d in o.map(index,V,1) for k,v in d.items()},open('idx.json','w'))
    IDX=json.load(open('idx.json')); print(len(IDX),'worst match',max(e for _,e in IDX.values()),round(time.time()-t),flush=True); only=sys.argv[2:]
    if only: IDX={n:IDX[n] for n in only}
    J=[(g,a,a+240,int(sys.argv[1])) for g in "fhjkgieab" for a in range(0,4800,240)]
    with Pool(4) as o: list(o.imap_unordered(work,J,1))
    print('done',round(time.time()-t))
