import cv2,numpy as np,json,os
from model import P
o={};a0=a1=0
for n,p in P.items():
    f='tex/%s.m.png'%n
    if p.get('flat') or p.get('like') or p.get('crop') or n[0]=='_' or not os.path.exists(f): continue
    m=cv2.imread(f,0); q=np.percentile(m[m>0],85)/200 if (m>0).any() else 0; seen=(m>0).mean(); k=float(np.clip(1.75*q**.6 if seen>.12 else 1,1,1.6)); o[n]=round(k,2) if m.size>20000 else 1.0; a0+=m.size; a1+=m.size*o[n]**2
json.dump(o,open('pp.json','w')); print(len(o),a0/4.19e6,a1/4.19e6,'sheets'); print({k:v for k,v in o.items() if v>1.2})
