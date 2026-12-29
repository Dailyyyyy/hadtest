import numpy as np,cv2,os,sys,pickle
A_=pickle.load(open(os.environ.get('MODEL','all.pkl'),'rb')); IM=A_['C']; Q=A_['Q']; col=A_['col']; F_=np.array([1,1,-1.])
def cam(n): return IM[n][:6]
def centre(n): a,b=IM[n][:2]; return (-a.T@b)*F_
def heading(n): return IM[n][0][2]*F_
def proj(n,P):
    a,b,f,cx,cy,k1=cam(n); X=(np.asarray(P,float)*F_)@a.T+b; z=X[...,2]; zz=np.where(np.abs(z)<1e-6,1e-6,z); x=X[...,0]/zz; y=X[...,1]/zz; q=1+k1*np.minimum(x*x+y*y,6); return np.stack([f*x*q+cx,f*y*q+cy],-1),np.where(z>0,z,-1)
_c={}
def img(n):
    if n not in _c:
        if len(_c)>40: _c.clear()
        _c[n]=cv2.imread(('img2/' if os.path.exists('img2/'+n+'.jpg') else 'img/')+n+'.jpg')
    return _c[n]
def size(n):  # pictures made by fuse.py are twice as large as the frames the cameras were found with
    return 2 if os.path.exists('img2/'+n+'.jpg') else 1
def hit(n,px,py,ax,val,hs=640):
    a,b,f,cx,cy,k1=cam(n); s=1280/hs; C=centre(n); D=(np.array([(px*s-cx)/f,(py*s-cy)/f,1])@a)*F_; return C+D*(val-C[ax])/D[ax]
