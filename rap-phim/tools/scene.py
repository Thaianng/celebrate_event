# Ghép phòng + 100 ghế + danh sách đèn thành scene.bin cho bake.cpp
import sys, json, numpy as np
from math import cos, radians
O=sys.argv[1]; r=np.load(O+'/room.npz'); s=np.load(O+'/seat.npz'); Z=np.load(O+'/lights.npz'); rng=np.random.default_rng(11); fy=lambda z:max(0,(z+5.5)*.075)
ALB=dict(wood=(.17,.085,.045),plaster=(.42,.35,.27),carpet=(.075,.03,.028),velvet=(.022,.06,.052),fabric=(.13,.115,.085),leather=(.12,.035,.028),brass=(.5,.36,.17),stage=(.2,.12,.065),dark=(.02,.019,.018),curtain=(.3,.022,.025))
def tris(d,P=None,NN=None,L=None,atlas=0):
    t=d['tri']; p=(d['p'] if P is None else P)[t]; n=(d['n'] if NN is None else NN)[t]; l=(d['l'] if L is None else L)[t]; a=np.concatenate([p,n,l,np.zeros((*l.shape[:2],1))],2).astype('f4').reshape(-1,27); return a,np.stack([d['m'],atlas+2*((d['o']==8)&(atlas==1)),(d['o']==9)*(atlas==0)],1).astype('i4')
# mặt ngồi gập lên 80 độ quanh bản lề (0,.43,.13)
def fold(d,a=radians(80)):
    k=np.zeros(len(d['p']),bool); k[d['tri'][d['o']==1].ravel()]=1; p,n=d['p'].copy(),d['n'].copy(); c,sn=np.cos(a),np.sin(a)
    for v in(p,n): y,z=v[k,1].copy(),v[k,2].copy(); v[k,1]=y*c-z*sn; v[k,2]=y*sn+z*c
    p[k]+=(0,.43,.13); return p,n
p,n=fold(s); p5,n5=fold(s,0.); out=[tris(r)]
for i in range(10):
    for j in range(10): z=-4.2+i; own=i==5 and j==5; out.append(tris(s,(p5 if own else p)+np.float32([(j-4.5)*.58,fy(z),z]),n5 if own else n,(s['l']+[j,i])/10,1))
D=np.concatenate([a for a,_ in out]); I=np.concatenate([b for _,b in out]); W=np.array([1,.60,.29]); W2=np.array([1,.66,.36]); Ls=[]
def pt(g,p,I_,ax=(0,-1,0),ci=-1.,co=-1.01,r=.03,c=W): Ls.append((0,g,p,ax,(0,0,0),(0,0,0),np.array(c)*I_,r,ci,co))
def rect(g,p,U,V,ax,L,c=W,big=0): Ls.append((1,g,p,ax,U,V,np.array(c)*L,2 if big else 0,0,0))
j=lambda s=.14:1+rng.uniform(-s,s)
for k,(x,y,z) in enumerate(Z['sconce']):
    q=j(.18)*(.55 if k==4 else 1)
    for d in(-1,1): pt(0,(x,y+d*.1,z),2.6*q*(1.15 if d>0 else .85),(0,d,0),cos(radians(25)),cos(radians(82)),.03)
for x,y,z in Z['pend']: pt(0,(x,y-.02,z),4.2*j(.08),(0,-1,0),-.1,-.5,.15,W2)
for x,y,z in Z['down']: pt(0,(x,y-.02,z),15*j(),(0,-1,0),cos(radians(14)),cos(radians(40)),.045,W2)
for a in(-1,1): rect(0,(a*3.06,6.05,1),(0,0,5.8),(.03,0,0),(0,1,0),2.6*j(.08)); rect(0,(0,6.05,1+a*5.96),(2.9,0,0),(0,0,.03),(0,1,0),2.6)
for x,y,z in Z['vest']:
    for d in(-1,1): pt(1,(x+(.05 if x<3 else -.05),y+d*.1,z),1.5*j(),(0,d,0),cos(radians(25)),cos(radians(82)),.03)
pt(1,(3.7,1.0875+2.8,10.3),6,(0,-.86,-.5),cos(radians(12)),cos(radians(38)),.04,W2)
for i in range(10):
    for a in(-1,1): z=-4.2+i; pt(1,(a*2.98,fy(z)+.33,z+.05),.24*j(.25),(a*.55,-.83,0),cos(radians(30)),cos(radians(75)),.02,W)
for a in(-1,1): rect(1,(a*4.78,2.55,-5.9),(0,0,.17),(0,.07,0),(-a,0,0),1.1,(.08,1,.42))
for x,y,z in Z['foot']: pt(2,(x,y+.02,z-.05),3.4*j(.2),(0,.5,-.866),cos(radians(35)),cos(radians(88)),.035,(1,.56,.24))
for i in range(5): pt(2,((i-2)*1.7,5.6,-7.2),1.6*j(),(0,-.97,-.25),cos(radians(20)),cos(radians(60)),.05,(1,.6,.3))
rect(3,(0,2.92,-8.74),(3.55,0,0),(0,1.5,0),(0,0,1),1,(1,1,1),1)
dt=np.dtype([('t','i4'),('g','i4'),('p','f4',3),('ax','f4',3),('U','f4',3),('W','f4',3),('c','f4',3),('r','f4'),('ci','f4'),('co','f4')]); La=np.array(Ls,dtype=dt)
with open(O+'/scene.bin','wb') as f: f.write(np.int32([len(D),10,len(La),0]).tobytes()+D.tobytes()+I.tobytes()+np.float32([ALB[k] for k in 'wood plaster carpet velvet fabric leather brass stage dark curtain'.split()]).tobytes()+La.tobytes())
print(len(D),'tam giác',len(La),'đèn')
json.dump({k:[[*map(lambda v:round(float(v),4),l[2]),round(float(l[6][0]),4)] for l in Ls if l[1]==g and l[0]==t and f(l)] for k,g,t,f in(('chan',2,0,lambda l:l[2][1]<2),('ghe',1,0,lambda l:abs(abs(l[2][0])-2.98)<.01))}|{k:np.round(Z[k],4).tolist() for k in('sconce','pend','down','vest')},open(O+'/den.json','w'))
