from geo import *
s=(Q[:,1]>-.4)&(Q[:,1]<.45)&(Q[:,0]>-16)&(Q[:,0]<0)&(Q[:,2]>-8.2)&(Q[:,2]<-2.2)&~((Q[:,0]>-6.9)&(Q[:,2]>-5.4))
s&=~((np.hypot(Q[:,0]+6.8,Q[:,2]+3.5)<1.48))&~(np.hypot(Q[:,0]+8.08,Q[:,2]+4.98)<.36)&~(np.hypot(Q[:,0]+9.9,Q[:,2]+2.7)<.4)
q=Q[s]; f=lambda x,d:np.stack([np.ones_like(x),x,d,x*d,d*d,x*x],-1); w=np.ones(len(q),bool)
for _ in range(12):
    c=np.linalg.lstsq(f(q[w][:,0],q[w][:,2]),q[w][:,1],rcond=None)[0]; e=q[:,1]-f(q[:,0],q[:,2])@c; w=abs(e)<(.12 if _<4 else .05)
print(w.sum(),len(q),c.tolist())
for d in (-8,-7,-6,-5,-4,-3,-2.2): print(d,[(float(x),(f(np.array(x),np.array(d))@c).round(3)) for x in (-15.,-13.,-11.,-9.,-7.,-5.,-3.)])
json.dump(c.tolist(),open('ground.json','w'))
