# The columns of the covered Cardo. The videos' camera positions are 10-15 cm off beside them, enough for paint.py to put the wall behind
# onto their flanks. So each is cut out of the frame that stands in front of it, unwrapped round the shaft, and carried on round the back.
import sys,os; sys.argv=['x']
from geo import *
from model import P,CO,pl
STD=[.38,.30,.20,.10,.0]   # heights of the base's rings above the foot, as in the model
# frame, distance, y of the top rim, then (y at the middle, left, right): high on the shaft, shaft's end, ring, hollow, thick ring, foot
C=[('h283',3.4,540,[(565,547,663),(745,530,650),(768,524,655),(782,514,660),(800,503,670),(826,503,670)]),
 ('h278',2.3,0,[(10,385,574),(792,370,537),(826,364,546),(862,352,560),(905,328,572),(945,328,572)]),
 ('h270',2.7,0,[(21,444,610),(748,396,533),(776,393,537),(820,383,547),(848,358,558),(878,358,558)]),
 ('h234',5.4,0,[(12,410,488),(618,370,437),(628,369,440),(637,367,446),(645,366,455),(655,366,455)]),
 ('h229',3.5,0,[(21,44,173),(702,71,180),(720,66,186),(735,62,192),(750,56,200),(768,56,200)]),
 ('h225',2.3,264,[(290,54,242),(802,57,225),(835,46,236),(870,34,250),(918,8,268),(962,8,268)]),
 ('h216',2.3,238,[(262,405,581),(848,360,510),(862,355,508),(876,350,510),(894,341,519),(914,341,519)]),
 ('h165',4.7,456,[(470,35,117),(700,39,130),(710,36,134),(719,33,139),(728,28,146),(740,28,146)]),
 ('h162',1.8,492,[(520,100,301),(980,102,295),(1003,90,312),(1022,82,322),(1045,72,332),(1075,72,332)]),
 ('h156',2.4,652,[(660,523,691),(790,506,674),(812,492,674),(872,484,672),(915,455,697),(958,455,697)])]
lerp=lambda a,b,t:a+(b-a)*t; PI=np.pi
def unwrap(i):
    f,D,top,R=C[i]; x,d,h1,r=CO[i]; I=cv2.imread(f'img2/{f}.jpg'); K=I.shape[1]/720; V=P[f'co{i}']['V']; H1,H0=V[:,1].max(),V[:,1].min()+.03; L=H1-H0; ppm=230; h=np.arange(int((L+.03)*ppm)); up=L-(h+.5)/ppm    # height above the foot
    (ya,la,ra),(yb,lb,rb)=R[0],R[1]; yy=np.arange(top,yb+1.); w=lerp(ra-la,rb-lb,(yy-ya)/(yb-ya)); el=np.cos(np.arctan2(.55,D)); m=np.r_[0,np.cumsum((2*r/w/el)[::-1])]+STD[0]; ys=np.r_[yb+1,yy[::-1]]   # height of each row of the picture on the shaft
    A=[q for q in R]; hy=np.interp(up,np.r_[STD[::-1]],[q[0] for q in A[1:]][::-1]); s=up>STD[0]; u=up[s].copy(); T=m[-1]; k=1.
    if top>5: k=(T-STD[0])/(L-STD[0]); u=STD[0]+(u-STD[0])*k
    else:
        e=T-.05; sp=e-1.3; z=u>e; q=(u[z]-e)%(2*sp); u[z]=e-np.minimum(q,2*sp-q)   # above the frame the shaft goes on as it was below
    hy[s]=np.interp(u,m,ys); print(f'co{i}',f,'seen',round(float(T),2),'model',round(L,2),'k',round(k,2))
    lx=np.interp(hy,[q[0] for q in A],[q[1] for q in A]); rx=np.interp(hy,[q[0] for q in A],[q[2] for q in A]); e=hy<ya; lx[e]=la+(hy[e]-ya)*(lb-la)/(yb-ya); rx[e]=ra+(hy[e]-ya)*(rb-ra)/(yb-ya)
    n=int(2*np.pi*r*ppm); cam=centre(f); a0=np.arctan2(cam[2]-d,cam[0]-x); th=((np.arange(n)+.5)/n*2*np.pi-a0+np.pi)%(2*np.pi)-np.pi
    # facing the camera as filmed, the same third again twice round the back, with soft joins
    tilt=((la+ra)-(lb+rb))/2/(yb-ya); hw=(rx-lx)/2*.955; cx=(lx+rx)/2; eye=1.43
    def pic(t):
        sg=hw[:,None]*np.clip((eye-np.minimum(up,2.6))/D,-.6,.8)[:,None]*(1-np.cos(t))[None]; o=hw[:,None]*np.sin(t)[None]; X=cx[:,None]+o+sg*tilt; Y=hy[:,None]-sg+o*tilt
        return cv2.remap(I,(X*K+K/2-.5).astype('f'),(Y*K+K/2-.5).astype('f'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype('f')
    B=PI/3; O=np.radians(7); t0=(th+B)%(2*B)-B; a=np.zeros((len(up),n,3),'f')
    m=np.arange(int(2*(B+O)*r*ppm)); tm=(m+.5)/len(m)*2*(B+O)-B-O; g=pic(tm); g=np.median(g[up>.45],0); g=cv2.GaussianBlur(g[None],(0,0),len(m)/14)[0]; g/=g.mean(0); G=lambda t:np.stack([np.interp(t,tm,g[:,c]) for c in range(3)],-1)[None]**.9   # the lamp's shading, taken out
    q=lambda t:pic(t)/G(t); e=np.clip((np.abs(t0)-B+O)/(2*O),0,.5); e=np.where(np.abs(t0)>B-O,e*1.,0); w=(3*(2*e)**2-2*(2*e)**3)/2; a=q(t0)*(1-w)[None,:,None]+q(np.clip(t0-np.sign(t0)*2*B,-B-O,B+O))*w[None,:,None]
    if h1>1.7: # capital: the clearest of the row
        c=cv2.imread('img2/h234.jpg'); q=np.float32([[318,126],[381,122],[372,198],[330,200]])*c.shape[1]/720; hc=int(.42*ppm); wc=n//4; M=cv2.getPerspectiveTransform(q,np.float32([[0,0],[wc,0],[wc,hc],[0,hc]])); c=cv2.warpPerspective(c,M,(wc,hc),flags=cv2.INTER_CUBIC).astype('f'); c=np.hstack([c,c[:,::-1]]*3)[:,:n]; c=80+(c-80)*.85; c*=np.minimum(a[hc:hc*3].mean((0,1))/c.mean((0,1))*.8,1.25); w=np.clip((hc-np.arange(hc))/12,0,1)[:,None,None]; a[:hc]=c*w+a[:hc]*(1-w)
    y=np.percentile(a.mean(-1),60); a*=min(1,182/y); an=(np.arange(n)+.5)/n*2*np.pi; a*=(.9+.13*np.cos(an+np.radians(110)))[None,:,None]   # not whiter than the street round it; a little darker on the side away from the arches
    a=np.clip(a,0,255).astype(np.uint8); cv2.imwrite(f'tex/co{i}.png',a); cv2.imwrite(f'tex/co{i}.m.png',np.full(a.shape[:2],255,np.uint8)); return a
if __name__=='__main__':
    for i in range(len(CO)): unwrap(i)
