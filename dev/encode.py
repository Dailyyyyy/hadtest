import numpy as np,sys,base64,json
K=float(sys.argv[1]) if len(sys.argv)>1 else 9
E=np.fromfile('dev/raw.f32',np.float32).reshape(-1,3); E=np.maximum(E,0)
L=E@np.float32([.3,.6,.1])+1e-6
m=1.3*(1-np.exp(-(L*K)**.62))          # filmic-style shoulder, lifts the shadows
c=np.maximum(E,1e-6)/L[:,None]; c=c**.55; c/= (c@np.float32([.3,.6,.1]))[:,None]
o=np.clip(c*m[:,None],0,1.5)/1.5
json.dump({'rgb':base64.b64encode(np.round(np.sqrt(o)*255).astype(np.uint8).tobytes()).decode()},open('web/light.json','w')); print(len(E),np.percentile(m,[5,25,50,75,95]).round(2))
