# a small picture of fine stone grain that repeats without a seam: pits, scratches and speckle
import cv2,numpy as np
N=512; r=np.random.default_rng(5); bl=lambda a,s:np.real(np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(np.pi*s)**2*(np.fft.fftfreq(N)[:,None]**2+np.fft.fftfreq(N)[None]**2))))
n=lambda s:(lambda a:a/a.std())(bl(r.normal(0,1,(N,N)),s))
g=n(.8)*.35+n(2)*.4+n(5)*.35+n(14)*.3; p=n(2.6)+.7*n(7); pits=np.clip(p-1.7,0,1.2)*2.2; p2=n(1.3); g-=pits+np.clip(p2-2.1,0,1)*1.6; g+=np.clip(np.roll(p,(-2,-2),(0,1))-1.9,0,.8)*.9   # lit rim of each pit
g=(g-g.mean())/g.std(); cv2.imwrite('../../web/walk/grain.jpg',np.clip(128+g*34,0,255).astype(np.uint8),[1,82])
