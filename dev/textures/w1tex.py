import cv2,numpy as np,json
fr=cv2.imread('w/034.png'); W,H=600,1640
z=lambda x,y:(800+x/3,160+y/3)
q=np.float32([z(44,-8),z(958,-8),z(945,2100),z(152,2100)])
M=cv2.getPerspectiveTransform(q,np.float32([(0,0),(W,0),(W,H),(0,H)]))
o=cv2.warpPerspective(fr,M,(W,H),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_CONSTANT)
yb=int(cv2.perspectiveTransform(np.float32([[z(500,1668)]]),M)[0,0,1]); print('real picture down to',yb,'of',H)
tail=o[yb-10:yb-2].copy(); a0,a1=215,305; tail[:,a0:a1]=np.linspace(tail[:,a0-12:a0].mean((0,1)),tail[:,a1:a1+12].mean((0,1)),a1-a0)[None]
row=cv2.GaussianBlur(np.repeat(np.median(tail,0)[None],3,0).astype(np.uint8),(9,1),0)[1].astype(np.float32)
g=row.mean(1); board=np.where(g<110)[0]; l,r=board.min(),board.max(); print('board',l,r)
rng=np.random.default_rng(1); n=cv2.GaussianBlur(rng.normal(0,1,(H-yb,W)).astype(np.float32),(0,0),6)*14
o[yb:]=np.clip(row[None]+n[...,None],0,255)
lip=H-int(.075*H); light=np.float32(o[yb-200:yb,int(l*.35):int(l*.75)].reshape(-1,3).mean(0))
for y in range(lip,H):  # bottom of the light box, mitred like the sides
    f=(y-lip)/(H-lip); a=int(l*(1-f*.9)); b=int(r+(W-r)*f*.9); o[y,a:b]=np.clip(light*(0.93+.07*f),0,255)
o[lip-6:lip+10]=cv2.GaussianBlur(o,(1,9),0)[lip-6:lip+10]
b=cv2.GaussianBlur(o,(0,0),2.2); o=np.clip(o*1.5-b*.5,0,255).astype(np.uint8)
for x0,x1,y0,y1 in ((0,75,725,810),(515,600,435,540)):  # the model has its own screws
    k=np.linspace(0,1,y1-y0)[:,None,None]; o[y0:y1,x0:x1]=(o[y0-8:y0,x0:x1].mean(0)[None]*(1-k)+o[y1:y1+8,x0:x1].mean(0)[None]*k).astype(np.uint8)
cv2.imwrite('w1new.png',o); cv2.imwrite('/home/user/hadtest/web/tex/W1.jpg',o,[1,86])
P={'yeshiva-ring':(425,178),'double-spiral-ring':(585,172),'triple-spiral-ring':(685,165),'thin-open':(305,325),'yeshiva-bracelet':(470,310),'spiral':(655,320),'closed':(740,315),'bagel':(727,1545),'flat-heart':(725,880),'domed':(620,700)}
out={}
v=o.copy()
for k,p in P.items():
    x,y=cv2.perspectiveTransform(np.float32([[z(*p)]]),M)[0,0]; out[k]=(round(float(x/W),3),round(float(y/H),3)); cv2.circle(v,(int(x),int(y)),14,(0,0,255),3); cv2.putText(v,k,(int(x)-40,int(y)-18),0,.6,(0,255,255),2)
print(out); cv2.imwrite('w1chk.jpg',cv2.resize(np.hstack([v,o]),None,fx=.75,fy=.75))
