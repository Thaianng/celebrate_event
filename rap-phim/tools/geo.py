# Dựng hình rạp: chạy bằng python có bpy. Ra: $OUT/{room,seat}.npz (đỉnh theo góc mặt, uv ảnh, uv bản đồ sáng, sắc riêng, vật liệu, vật thể)
import sys, numpy as np, bpy
from math import sin, cos, pi, radians, hypot
OUT=sys.argv[1]; rng=np.random.default_rng(7)
MATS='wood plaster carpet velvet fabric leather brass stage dark curtain'.split(); M={n:i for i,n in enumerate(MATS)}
fy=lambda z: np.maximum(0,(np.minimum(z,9)+5.5)*.075)
A=np.asarray
class G:
    def __init__(s): s.p=[]
    # một mảnh: đỉnh, mặt, vật liệu; uv ảnh chiếu hộp theo mét trong hệ toạ độ riêng của mảnh, lệch ngẫu nhiên
    def add(s,v,f,mat,grain='h',tint=None,obj=0,X=None,uv=None):
        v=A(v,float); t=1+rng.uniform(-.13,.13) if tint is None else tint; off=rng.uniform(0,7,2)
        w=v if X is None else X(v); s.p.append((v,f,M[mat],grain,t,obj,w,off,uv))
    def box(s,c,d,mat,b=.004,**k):
        c=A(c,float); h=A(d,float)/2; b=min(b,*(h*.45)); V=[];I={}
        for i in(-1,1):
            for j in(-1,1):
                for l in(-1,1):
                    g=A([i,j,l]);
                    for a in range(3): o=h-b; o=o.copy(); o[a]=h[a]; I[i,j,l,a]=len(V); V.append(c+g*o)
        F=[]
        def q(ids,n):
            p=[A(V[i]) for i in ids]; nn=np.cross(p[1]-p[0],p[2]-p[0]); F.append(ids if nn@n>0 else ids[::-1])
        for a in range(3):
            e=[x for x in range(3) if x!=a]
            for sg in(-1,1):
                ids=[]
                for u,w in((-1,-1),(1,-1),(1,1),(-1,1)): g=[0]*3; g[a]=sg; g[e[0]]=u; g[e[1]]=w; ids.append(I[(*g,a)])
                n=np.zeros(3); n[a]=sg; q(ids,n)
            for u in(-1,1):
                for w in(-1,1):
                    g0=[0]*3; g0[e[0]]=u; g0[e[1]]=w; g1=list(g0); g0[a]=-1; g1[a]=1; n=A(g0,float); n[a]=0; q([I[(*g0,e[0])],I[(*g1,e[0])],I[(*g1,e[1])],I[(*g0,e[1])]],n)
        for i in(-1,1):
            for j in(-1,1):
                for l in(-1,1): q([I[i,j,l,a] for a in range(3)],A([i,j,l],float))
        s.add(V,F,mat,**k)
    def quad(s,p,mat,nu=1,nv=1,**k):
        a,b,c,d=[A(x,float) for x in p]; V=[(a*(1-u)+b*u)*(1-v)+(d*(1-u)+c*u)*v for v in np.linspace(0,1,nv+1) for u in np.linspace(0,1,nu+1)]
        s.add(V,[[j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i] for j in range(nv) for i in range(nu)],mat,**k)
    # hộp bo tròn chia lưới, disp(p,n) đẩy bề mặt: đệm, tay vịn, cánh cửa bọc da
    def rbox(s,d,r,n,mat,disp=None,**k):
        h=A(d,float)/2; V=[];F=[]; key={}
        def vid(p):
            q=tuple(np.round(p,6)); 
            if q not in key: key[q]=len(V); V.append(p)
            return key[q]
        def grid(N,L):  # dồn lưới về phía mép bo
            t=np.linspace(-1,1,N+1); e=min(.9,2.2*r/L); a=A([-1,-1+e*.12,-1+e*.4]); 
            return np.concatenate([a,np.linspace(-1+e,1-e,max(2,N-3)),-a[::-1]]) if N>5 else t
        for a in range(3):
            e=[x for x in range(3) if x!=a]; gu=grid(n[e[0]],d[e[0]]); gv=grid(n[e[1]],d[e[1]])
            for sg in(-1,1):
                P=np.zeros((len(gv),len(gu),3)); P[...,a]=sg*h[a]; P[...,e[0]]=gu[None]*h[e[0]]; P[...,e[1]]=gv[:,None]*h[e[1]]
                ids=[[vid(P[j,i]) for i in range(len(gu))] for j in range(len(gv))]
                flip=(sg>0)==(a==1)
                for j in range(len(gv)-1):
                    for i in range(len(gu)-1): q=[ids[j][i],ids[j][i+1],ids[j+1][i+1],ids[j+1][i]]; F.append(q[::-1] if flip else q)
        V=A(V); C=np.clip(V,-(h-r),h-r); N=V-C; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; V=C+N*r
        if disp: V=disp(V,N)
        s.add(V,F,mat,**k)
    def tube(s,P,r,mat,seg=8,closed=False,**k):
        P=A(P,float); n=len(P); T=(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)
        up=A([0,1,0]) if abs(T[0][1])<.9 else A([1,0,0]); V=[]; u=np.cross(T[0],up); u/=np.linalg.norm(u)
        for i in range(n): u=u-T[i]*(u@T[i]); u/=np.linalg.norm(u); w=np.cross(T[i],u); V+=[P[i]+r*(u*cos(a)+w*sin(a)) for a in np.arange(seg)/seg*2*pi]
        F=[[i*seg+(j+1)%seg,((i+1)%n)*seg+(j+1)%seg,((i+1)%n)*seg+j,i*seg+j] for i in range(n if closed else n-1) for j in range(seg)]
        if not closed: F+=[list(range(seg-1,-1,-1)),list(range((n-1)*seg,n*seg))]
        s.add(V,F,mat,**k)
    def lathe(s,c,prof,mat,seg=20,arc=(0,2*pi),X=None,**k):
        c=A(c,float); full=arc[1]-arc[0]>6.28; m=seg if full else seg+1; V=[c+A([r*cos(a),y,r*sin(a)]) for r,y in prof for a in(arc[0]+(arc[1]-arc[0])*np.arange(m)/seg)]
        F=[[i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m] for i in range(len(prof)-1) for j in range(seg)]
        s.add(V,F,mat,X=X,**k)
    # khung phào chạy quanh hình chữ nhật, góc cắt 45 độ; prof=[(ra ngoài, nhô lên)]
    def frame(s,o,U,Vv,w,h,prof,mat,**k):
        o,U,Vv=A(o,float),A(U,float),A(Vv,float); N=np.cross(U,Vv); cs=[(-1,-1),(1,-1),(1,1),(-1,1)]; m=len(prof)
        for e in range(4):
            a,b=cs[e],cs[(e+1)%4]; V=[o+U*c[0]*(w/2+d)+Vv*c[1]*(h/2+d)+N*n for c in(a,b) for d,n in prof]
            F=[[i,m+i,m+i+1,i+1] for i in range(m-1)]; p=[A(V[x]) for x in F[0]]; nn=np.cross(p[1]-p[0],p[2]-p[0]); d0=A(prof[1],float)-A(prof[0],float)
            ref=N*d0[0]-(U*(a[0]+b[0])/2+Vv*(a[1]+b[1])/2)*d0[1]
            if nn@ref<0: F=[q[::-1] for q in F]
            s.add(V,F,mat,**{'grain':'h' if e%2==0 else 'v',**k})
OGEE=lambda w,h:[(0,0),(0,h*.35),(w*.08,h*.42),(w*.2,h*.5),(w*.34,h*.72),(w*.5,h),(w*.66,h),(w*.72,h*.8),(w*.8,h*.72),(w*.94,h*.62),(w,h*.5),(w,0)]
STEP=lambda w,h:[(0,0),(0,h*.25),(w*.15,h*.3),(w*.18,h*.55),(w*.4,h*.7),(w*.62,h*.95),(w*.7,h),(w,h),(w,0)]
R=G(); XW=4.9; Y=np.array([0,1,0.])
# ---- sàn thảm nghiêng
R.quad([(-XW,0,-5.5),(-XW,fy(9),9),(XW,fy(9),9),(XW,0,-5.5)],'carpet',4,6,tint=1); R.quad([(-XW,0,-7),(-XW,0,-5.5),(XW,0,-5.5),(XW,0,-7)],'carpet',4,1,tint=1)
FV=fy(9)
# ---- tường bên
zb=[8.98,6.6,4.3,2.0,-.3,-2.6,-4.9,-6.98]; SC=[]
for sx in(-1,1):
    N=A([-sx,0,0.]); U=A([0,0,sx*1.]); at=lambda z,y,o=0:A([sx*(XW-o),y,z],float)
    q=[at(-7,-.2),at(9,-.2),at(9,6),at(-7,6)]; R.quad(q if sx>0 else q[::-1],'plaster',6,3,tint=1)
    for i in range(7):
        z1,z0=zb[i],zb[i+1]; m=(z0+z1)/2; L=z1-z0-.36; b=float(fy(z0))-.05; t=float(fy(m))+1.18
        R.box(at(m,(b+t)/2,.025),(.05,t-b,L),'wood',grain='h'); R.box(at(m,t+.02,.05),(.11,.05,L),'wood',b=.012); R.box(at(m,t-.05,.035),(.08,.06,L),'wood',b=.01)
        R.box(at(m,float(fy(z1))+.08,.04),(.08,.2,L),'wood',b=.012)
        n=3; pw=(L-.12)/n
        for j in range(n):
            c=at(z0+.18+.06+pw*(j+.5),(float(fy(z1))+.18+t-.08)/2,.05); hh=t-.08-float(fy(z1))-.18-.16
            R.frame(c,U,Y,pw-.16,hh-.02,OGEE(.04,.022),'wood'); R.box(c+N*.004,(.02,hh-.1,pw-.24),'wood',b=.009,grain='v')
        # tấm vải bọc êm phía trên, bề mặt hơi phồng và nhăn nhẹ
        y0,y1=t+.3,4.95; hh=y1-y0; c=at(m,(y0+y1)/2,.02); ph=rng.uniform(0,6,4)
        def puff(V,NN,hh=hh,L=L,ph=ph):
            e=(1-np.abs(V[:,1]/(hh/2-.1))**6).clip(0)*(1-np.abs(V[:,2]/(L/2-.2))**6).clip(0); w=.006*np.sin(V[:,1]*5+ph[0]+np.sin(V[:,2]*3+ph[1]))+.004*np.sin(V[:,2]*9+V[:,1]*4+ph[2]); V=V.copy(); V[:,0]+=np.sign(V[:,0])*e*(.035+w); return V
        R.rbox((.06,hh-.1,L-.3),.02,(1,14,14),'fabric',disp=puff,X=lambda v,c=c:v+c,tint=1+rng.uniform(-.06,.06)); R.frame(c+N*.01,U,Y,L-.3,hh-.1,OGEE(.07,.06),'wood')
    for i in range(8):
        z=np.clip(zb[i],-6.8,8.8); f=float(fy(z)); R.box(at(z,(f+5.15)/2,.07),(.14,5.15-f,.36),'wood',b=.01,grain='v'); R.box(at(z,f+.14,.09),(.19,.3,.42),'wood',b=.015)
        for d in(-.12,-.06,0,.06,.12): R.box(at(z+d,(f+5.05)/2+.1,.145),(.02,5.05-f-.55,.032),'wood',b=.007,grain='v')
        for h,o,w in((5.1,.1,.42),(5.19,.13,.48),(5.27,.11,.44)): R.box(at(z,h,o/1),(o*2,.075,w),'wood',b=.018)
        if 0<i<7:
            y=f+2.45; SC.append((sx*(XW-.27),y,z)); a0=0 if sx<0 else pi
            R.box(at(z,y,.165),(.02,.34,.13),'brass',b=.006); R.box(at(z,y,.2),(.09,.025,.03),'brass',b=.006)
            prof=[(.088,-.15),(.094,-.15),(.094,-.135),(.088,-.13),(.088,.13),(.094,.135),(.094,.15),(.088,.15),(.082,.15),(.082,-.15),(.088,-.15)]
            R.lathe(at(z,y,.2),prof,'brass',seg=14,arc=(a0-pi/2,a0+pi/2))
# ---- trần: vành phẳng, hốc hắt sáng, phào, hoa trần
H=5.95; rx,rz0,rz1=2.9,-4.8,6.8; rc=(rz0+rz1)/2; rl=rz1-rz0
for a,b,c,d in((-XW,-rx,-7,9),(rx,XW,-7,9),(-rx,rx,-7,rz0),(-rx,rx,rz1,9)): R.quad([(a,H,c),(b,H,c),(b,H,d),(a,H,d)],'plaster',2,5,tint=1)
R.quad([(-rx-.25,H+.5,rz0-.25),(rx+.25,H+.5,rz0-.25),(rx+.25,H+.5,rz1+.25),(-rx-.25,H+.5,rz1+.25)],'plaster',4,8,tint=1)
R.frame((0,H,rc),(1,0,0),(0,0,1),rl*0+2*rx,rl,[(.25,.5),(.25,.02),(0,.02),(0,.14),(-.02,.14),(-.03,0)][::1],'plaster',tint=1) if 0 else None
for sg in(-1,1):
    R.box((sg*(rx+.02),H+.05,rc),(.05,.18,rl+.09),'plaster',b=.012,tint=1); R.box((0,H+.05,rc+sg*(rl/2+.02)),(2*rx+.09,.18,.05),'plaster',b=.012,tint=1)
    R.box((sg*(rx+.265),H+.25,rc),(.03,.52,rl+.56),'plaster',tint=1); R.box((0,H+.25,rc+sg*(rl/2+.265)),(2*rx+.56,.52,.03),'plaster',tint=1)
U_,V_=A([1,0,0.]),A([0,0,1.])
R.frame((0,H,rc),U_,V_,2*rx+.1,rl+.1,OGEE(.2,-.05),'plaster',tint=1.03)
for d,h in((-.0,.34),): R.frame((0,H+.0,1),U_,V_,2*XW-.68,16-.68,[(0,0),(.05,-.0),(.07,-.05),(.16,-.07),(.2,-.16),(.28,-.2),(.3,-.33),(.34,-.36),(.34,-.45)],'plaster',tint=1.03)
PEND=[(0,4.98,z) for z in(4.6,1.0,-2.6)]
for x,y,z in PEND:
    R.lathe((x,H+.5,z),[(.0,-.06),(.12,-.06),(.16,-.045),(.24,-.04),(.3,-.02),(.38,-.018),(.42,0)],'plaster',seg=28,tint=1.02); R.tube([(x,H+.46,z),(x,y+.2,z)],.009,'brass',6); R.lathe((x,y,z),[(.02,.24),(.05,.2),(.06,.17),(.225,.145),(.24,.135),(.24,.115),(.225,.11)],'brass',seg=28)
DOWN=[(sx*3.85,H,z) for sx in(-1,1) for z in(5.4,1.6,-2.2)]
for x,y,z in DOWN: R.lathe((x,y,z),[(.055,.0),(.06,-.012),(.085,-.012),(.09,0)],'brass',seg=18)
# ---- tường sân khấu, khung phào, bục
OX,OT=4.12,5.05
for q in([(-XW,-.1),(-OX,-.1),(-OX,6),(-XW,6)],[(OX,-.1),(XW,-.1),(XW,6),(OX,6)],[(-OX,OT),(OX,OT),(OX,6),(-OX,6)]): R.quad([(x,y,-7) for x,y in q],'plaster',2,3,tint=1)
R.frame((0,(OT-1)/2,-7),U_,Y,2*OX,OT+1,STEP(.42,.17),'plaster',tint=1.05); R.frame((0,(OT-1)/2,-6.83),U_,Y,2*OX+.5,OT+1.5,OGEE(.09,.035),'brass',tint=1)
R.frame((0,(OT-1)/2,-7),U_,Y,2*OX,OT+1,[(0,-.45),(0,0)],'dark')
SY=.78; R.quad([(-4.5,SY,-6.42),(4.5,SY,-6.42),(4.5,SY,-9.5),(-4.5,SY,-9.5)],'stage',4,2,tint=1); R.box((0,SY-.02,-6.4),(9.0,.06,.09),'wood',b=.02); R.box((0,SY/2-.03,-6.46),(9.0,SY,.05),'wood',grain='h')
for sg in(-1,1): R.box((sg*4.5,SY/2-.03,-6.72),(.05,SY,.56),'wood')
for i in range(9): c=A([(i-4)*.98,SY/2-.02,-6.435]); R.frame(c,U_,Y,.74,.42,OGEE(.045,.024),'wood'); R.box(c,(.66,.34,.02),'wood',b=.009)
FOOT=[((i-4)*.94,SY+.05,-6.62) for i in range(9)]
for i,(x,y,z) in enumerate(FOOT):  # chao đèn chân sân khấu: vỏ sò đồng quay lưng về khán giả
    R.lathe((x,SY,z),[(.125,0),(.125,.03),(.118,.075),(.1,.115),(.07,.148),(.03,.163),(0,.166)],'brass',seg=14,arc=(0+.05,pi-.05),tint=1+rng.uniform(-.1,.1)); R.box((x,SY+.008,z),(.27,.016,.05),'brass')
for a,b in(((-4.55,-9.5),(-4.55,-6.95)),((4.55,-9.5),(4.55,-6.95)),((-4.6,-9.45),(4.6,-9.45))): R.quad([(a[0],0,a[1]),(b[0],0,b[1]),(b[0],6.3,b[1]),(a[0],6.3,a[1])],'dark')
R.quad([(-4.6,6.2,-9.5),(4.6,6.2,-9.5),(4.6,6.2,-7),(-4.6,6.2,-7)],'dark')
SW,SH,SC_Y,SZ=7.1,3.0,2.92,-8.75; R.frame((0,SC_Y,SZ),U_,Y,SW,SH,[(0,0),(0,.03),(.5,.03),(.5,-.05)],'dark')
# ---- tường sau, cửa
DX0,DX1,DH=2.9,4.5,2.25; zB=9.
for x0,x1,y0,y1 in((-XW,DX0,1,6),(DX1,XW,1,6),(DX0,DX1,FV+DH,6)):
    R.quad([(x1,y0,zB),(x0,y0,zB),(x0,y1,zB),(x1,y1,zB)],'plaster',3,2,tint=1)
ux=A([-1.,0,0]); c=lambda x,y,o=0:A([x,y,zB-o],float)
R.frame(c((DX0+DX1)/2,FV+DH/2-.5),ux,Y,DX1-DX0,DH+1,STEP(.15,.06),'wood')
for i in range(3):
    m=-4.7+2.45*(i+.5); L=2.35; R.box(c(m,FV+.6,.025),(L,1.2,.05),'wood'); R.box(c(m,FV+1.22,.05),(L+.1,.05,.11),'wood',b=.012); R.box(c(m,FV+.09,.04),(L+.1,.2,.08),'wood',b=.012)
    for j in(-1,1): k=c(m+j*L/4,FV+.68,.05); R.frame(k,ux,Y,L/2-.2,.78,OGEE(.04,.022),'wood'); R.box(k,(L/2-.28,.7,.02),'wood',b=.009,grain='v')
PW=(0,4.72,zB); R.frame(c(0,4.72),ux,Y,.5,.3,OGEE(.07,.05),'brass'); R.quad([(.25,4.57,zB-.002),(-.25,4.57,zB-.002),(-.25,4.87,zB-.002),(.25,4.87,zB-.002)],'dark')
# ---- phòng đệm trước cửa
vx0,vx1,vz1,VH=2.0,5.4,14.6,2.85; zF=9.2; top=FV+VH; xm=(DX0+DX1)/2
R.quad([(vx0,FV,zB),(vx0,FV,vz1),(vx1,FV,vz1),(vx1,FV,zB)],'carpet',2,4,tint=1); R.quad([(vx0,top,zF),(vx1,top,zF),(vx1,top,vz1),(vx0,top,vz1)],'plaster',2,3,tint=1)
for x0,x1,y0,y1 in((vx0,DX0,FV,top),(DX1,vx1,FV,top),(DX0,DX1,FV+DH,top)): R.quad([(x0,y0,zF),(x1,y0,zF),(x1,y1,zF),(x0,y1,zF)],'plaster',2,2,tint=1)
R.quad([(vx1,FV,vz1),(vx0,FV,vz1),(vx0,top,vz1),(vx1,top,vz1)],'plaster',2,2,tint=1)
for x,sg in((DX0,1),(DX1,-1)): R.quad([(x,FV,zF),(x,FV,zB),(x,FV+DH,zB),(x,FV+DH,zF)][::1 if sg>0 else -1],'wood')
R.quad([(DX0,FV+DH,zB),(DX1,FV+DH,zB),(DX1,FV+DH,zF),(DX0,FV+DH,zF)],'wood'); R.frame((xm,FV+DH/2-.5,zF),U_,Y,DX1-DX0,DH+1,STEP(.16,.06),'wood')
for sx,x in((-1,vx0),(1,vx1)):
    N=A([-sx,0,0.]); U=A([0,0,sx*1.]); q=[(x,FV,zF),(x,FV,vz1),(x,top,vz1),(x,top,zF)]; R.quad(q if sx>0 else q[::-1],'plaster',4,2,tint=1); L=(vz1-zF)/3
    for i in range(3):
        m=zF+L*(i+.5); p=lambda y,o,m=m:A([x-sx*o,FV+y,m]); R.box(p(.55,.02),(.04,1.1,L),'wood'); R.box(p(1.12,.045),(.1,.05,L),'wood',b=.012); R.box(p(.09,.035),(.07,.2,L),'wood',b=.012)
        for j in(-1,1): k=p(.62,.04)+A([0,0,j*L/4]); R.frame(k,U,Y,L/2-.18,.7,OGEE(.04,.022),'wood'); R.box(k,(.02,.62,L/2-.26),'wood',b=.009,grain='v')
for x0,x1 in((vx0,DX0-.16),(DX1+.16,vx1)): m,L=(x0+x1)/2,x1-x0; R.box((m,FV+.55,zF+.02),(L,1.1,.04),'wood'); R.box((m,FV+1.12,zF+.045),(L,.05,.1),'wood',b=.012); R.box((m,FV+.09,zF+.035),(L,.2,.07),'wood',b=.012); R.frame((m,FV+.62,zF+.04),U_,Y,L-.2,.7,OGEE(.04,.022),'wood')
R.frame((xm,top,(zF+vz1)/2),U_,V_,vx1-vx0-.36,vz1-zF-.36,[(0,0),(.03,-.0),(.05,-.04),(.12,-.06),(.15,-.13),(.18,-.18)],'plaster',tint=1.03)
VS=[(vx0+.13,FV+1.9,11.0),(vx1-.13,FV+1.9,11.0)]
for (x,y,z),sx in zip(VS,(-1,1)):
    a0=0 if sx<0 else pi; w=x+sx*.13; R.box((w-sx*.01,y,z),(.02,.34,.13),'brass',b=.006); prof=[(.088,-.15),(.094,-.15),(.094,.15),(.082,.15),(.082,-.15),(.088,-.15)]; R.lathe((x,y,z),prof,'brass',seg=18,arc=(a0-pi/2,a0+pi/2)); R.box((w-sx*.06,y,z),(.12,.025,.03),'brass',b=.006)
# cột dây chắn bằng đồng và dây nhung
for sx in(-1,1):
    px=xm+sx*1.12; P=[]
    for z in(9.75,11.55): R.lathe((px,FV,z),[(.16,0),(.16,.012),(.15,.022),(.06,.04),(.026,.06),(.022,.1),(.022,.9),(.034,.905),(.034,.94),(.022,.945),(.02,.965),(.036,.985),(.04,1.01),(.03,1.04),(0,1.05)],'brass',seg=18)
    t=np.linspace(0,1,22); R.tube(np.stack([px+0*t,FV+.9-.30*(1-(2*t-1)**2),9.78+1.74*t],1),.019,'velvet',8,tint=1.1)
# ---- cánh cửa bọc da trám, gốc ở bản lề (vật thể 1, 2)
for o,(hx,sg) in enumerate(((DX0,1),(DX1,-1)),1):
    W_,HH=.796,2.23; cx=hx+sg*W_/2; X=lambda v,cx=cx:v+A([cx,FV+HH/2+.008,9.1]); P=.2
    def tuft(V,N,P=P):
        V=V.copy(); u,v=V[:,0]/P,V[:,1]/P; a=(u+v)/1; b=(u-v)/1; da=np.abs(a-np.round(a)); db=np.abs(b-np.round(b)); e=((W_/2-.075-np.abs(V[:,0]))/.05).clip(0,1)*((HH/2-.09-np.abs(V[:,1]))/.05).clip(0,1)*(V[:,1]>-.72)
        g=.017*(1-np.exp(-(np.minimum(da,db)/.13)**1.3))-.012*np.exp(-((da**2+db**2)/.012)); V[:,2]+=np.sign(V[:,2])*e*g; return V
    R.rbox((W_,HH,.05),.012,(34,92,1),'leather',disp=tuft,X=X,obj=o,tint=1)
    for i in range(-2,3):
        for j in range(-12,13):
            u,v=i*P/2,j*P/2
            if (i+j)%2==0 and abs(u)<W_/2-.1 and -.68<v<HH/2-.1:
                for s in(-1,1): R.add([X(A([u+.011*cos(a)*r,v+.011*sin(a)*r,s*(.021+.007*(1-r))])) for r in(1,.6) for a in np.arange(7)/7*2*pi]+[X(A([u,v,s*.029]))],[([k,(k+1)%7,7+(k+1)%7,7+k])[::s] for k in range(7)]+[[7+k,7+(k+1)%7,14][::s] for k in range(7)],'brass',obj=o,tint=1)
    for s in(-1,1):
        R.box(X(A([0,-.93,s*.0275])),(W_-.09,.3,.006),'brass',b=.002,obj=o,tint=1); hxx=sg*(W_/2-.11); R.tube([X(A([hxx,y,s*z])) for y,z in((-.32,.03),(-.32,.07),(-.3,.085),(.3,.085),(.32,.07),(.32,.03))],.013,'brass',10,obj=o,tint=1)
        for d in(-1,1): R.box(X(A([d*(W_/2-.035),.0,s*.027])),(.012,HH-.06,.005),'brass',b=.002,obj=o,tint=1)
# ---- màn thay thế, chỉ dùng khi dò tia (vật thể 9)
xs=np.linspace(-4.3,4.3,150); V=[];F=[]
for y in(SY+.01,2.2,3.7,5.4): V+=[(x,y,-7.55+.1*sin(x*2*pi/.36)) for x in xs]
for j in range(3): F+=[[j*150+i,j*150+i+1,j*150+151+i,j*150+150+i] for i in range(149)]
R.add(V,F,'curtain',obj=9,tint=1)
# ================= GHẾ (gốc: sàn, giữa ghế; nhìn về -z)
S=G(); tl=radians(13); by=.44
def back(v): v=A(v,float); y,z=v[:,1],v[:,2]; return np.stack([v[:,0],by+y*cos(tl)-z*sin(tl),.16+y*sin(tl)+z*cos(tl)],1)
def bdisp(V,N):
    V=V.copy(); f=N[:,2]<.2; x,y=V[:,0],V[:,1]; k=(np.abs(x)/.235).clip(0,1); V[:,2]-=np.where(f,.03*(1-k**3)*(1-(np.abs(y)/.27).clip(0,1)**4)+.012*np.exp(-((y+.12)/.09)**2),0)
    for s in(-.142,-.048,.048,.142): V[:,2]+=np.where(f,.02*np.exp(-((x-s)/.011)**2)*(1-(np.abs(y)/.255).clip(0,1)**10),0)
    V[:,1]+=.012*(1-k**2)*(y>.2); return V
S.rbox((.5,.53,.085),.034,(23,14,4),'velvet',disp=bdisp,X=lambda v:back(v+A([0,.27,-.005])),tint=1)
def shell(V,N): V=V.copy(); V[:,2]-=.05*(np.abs(V[:,0])/.26)**3; V[:,2]+=.02*(1-(V[:,1]/.3)**2); return V
S.rbox((.515,.56,.014),.006,(12,8,1),'wood',disp=shell,X=lambda v:back(v+A([0,.235,.058])),tint=1)
rr=lambda w,h,r,n=5:[(sx*(w/2-r)+r*cos(a),sy*(h/2-r)+r*sin(a)) for sx,sy,a0 in((1,1,0),(-1,1,pi/2),(-1,-1,pi),(1,-1,1.5*pi)) for a in a0+np.linspace(0,pi/2,n)]
S.tube(back([(x,y+.27,-.036) for x,y in rr(.468,.5,.05)]),.0045,'velvet',5,closed=True,tint=1.15,obj=8)
S.add(back([(x*.05,y*.032+.37,.0915) for x,y in [(0,0)]+[(cos(a),sin(a)) for a in np.arange(20)/20*2*pi]]),[[0,i+1,(i+1)%20+1] for i in range(20)],'brass',tint=1)
for sx in(-1,1):
    x=sx*.276; P=[(-.2,.585),(-.235,.61),(-.2,.625),(.2,.632),(.235,.6),(.2,.4),(.11,.2),(.12,.02),(.17,0),(-.1,0),(-.06,.02),(-.03,.2),(-.09,.42)]; n=len(P)
    S.add([(x+s*.0125,y,z) for s in(-1,1) for z,y in P],[list(range(n))[::-1],list(range(n,2*n))]+[[(i+1)%n,n+(i+1)%n,n+i,i] for i in range(n)],'dark',tint=1)
    S.rbox((.05,.034,.36),.014,(4,3,7),'wood',X=lambda v,x=x:v+A([x,.647,-.02]),tint=1)
def sdisp(V,N): V=V.copy(); k=(np.abs(V[:,0])/.23).clip(0,1); l=(np.abs(V[:,2])/.22).clip(0,1); V[:,1]+=np.where(N[:,1]>.2,.028*(1-k**3)*(1-l**3),0)+np.where(N[:,1]>.2,-.012*np.exp(-((V[:,2]-.02)/.01)**2)*(1-k**8),0); return V
# mặt ngồi: gốc ở bản lề, gập lên khi trống (vật thể 1)
S.rbox((.485,.1,.45),.036,(12,4,14),'velvet',disp=sdisp,X=lambda v:v+A([0,0,-.235]),obj=1,tint=1); S.box((0,-.056,-.22),(.44,.014,.38),'wood',obj=1,tint=1,b=.005)
# ================= mở uv bản đồ sáng, tách theo góc mặt
def pack(L,vi,F,V,ob,size):
    # gom mảnh rồi xếp kệ, tìm tỉ lệ lớn nhất còn vừa; viền ghế (vật thể 8) mượn uv của đỉnh đệm gần nhất
    n=len(L); par=list(range(n))
    def fd(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    o=0; key={}
    for f in F:
        for i in range(len(f)):
            a=fd(o); b=fd(o+i); par[b]=a; k=(vi[o+i],*np.round(L[o+i],5)); 
            if k in key: par[fd(key[k])]=fd(o+i)
            else: key[k]=o+i
        o+=len(f)
    R_=A([fd(i) for i in range(n)]); out=np.zeros((n,2)); isl=[]
    for k in np.unique(R_[ob!=8]):
        ix=np.where(R_==k)[0]; q=L[ix]-L[ix].min(0); w,h=q.max(0)
        if h>w: q=q[:,::-1]; w,h=h,w
        isl.append((h,w,ix,q))
    isl.sort(key=lambda t:-t[0]); m=2.2/size
    def tryp(sc,put=False):
        x=m; y=m; row=0
        for h,w,ix,q in isl:
            if x+w*sc+m>1: x=m; y+=row+m; row=0
            if x+w*sc+m>1 or y+h*sc+m>1: return False
            if put: out[ix]=q*sc+(x,y)
            x+=w*sc+m; row=max(row,h*sc)
        return True
    lo,hi=0,50
    for _ in range(40):
        c=(lo+hi)/2; lo,hi=(c,hi) if tryp(c) else (lo,c)
    tryp(lo,True); a=np.where(ob==0)[0]; b=np.where(ob==8)[0]; nr=lambda a:[a[np.argmin(((V[vi[a]]-V[vi[i]])**2).sum(1))] for i in b]
    k=np.bincount(R_[nr(a)]).argmax(); out[b]=out[nr(a[R_[a]==k])]
    return out
def bake(g,name,ang,margin,size):
    V=[];F=[];mi=[];ob=[];tt=[];uv=[]; o=0
    for v,f,m,gr,t,obj,w,off,_ in g.p:
        for q in f:
            p=v[q]; n=np.cross(p[1]-p[0],p[2]-p[0]) if len(q)<5 else sum(np.cross(p[i]-p[0],p[i+1]-p[0]) for i in range(1,len(q)-1)); a=int(np.argmax(np.abs(n))); e=((2,1),(0,2),(0,1))[a]; c=p[:,e]; c=c[:,::-1] if gr=='v' else c
            F.append([i+o for i in q]); mi.append(m); ob.append(obj); tt.append(t); uv.append(c+off)
        V.append(w); o+=len(v)
    V=np.concatenate(V); me=bpy.data.meshes.new(name); me.from_pydata([(x,-z,y) for x,y,z in V.tolist()],[],F); ob_=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob_); bpy.context.view_layer.objects.active=ob_; ob_.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=radians(38)); me.uv_layers.new(name='l'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=radians(ang),island_margin=margin,area_weight=.3,correct_aspect=False,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',scale=True,margin_method='FRACTION',margin=margin,shape_method='AABB' if size>999 else 'CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    nl=len(me.loops); L=np.zeros(nl*2,np.float32); me.uv_layers[0].data.foreach_get('uv',L); N=np.zeros(nl*3,np.float32); me.corner_normals.foreach_get('vector',N); N=N.reshape(-1,3); vi=np.zeros(nl,int); me.loops.foreach_get('vertex_index',vi); per=np.repeat(np.arange(len(F)),[len(f) for f in F]); L=pack(L.reshape(-1,2),vi,F,V,A(ob)[per],size).ravel().astype('f4') if size<999 else L
    me.calc_loop_triangles(); T=np.zeros(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('loops',T); P=np.zeros(len(me.loop_triangles),int); me.loop_triangles.foreach_get('polygon_index',P);
    np.savez(f'{OUT}/{name}.npz',p=V[vi].astype('f4'),n=np.stack([N[:,0],N[:,2],-N[:,1]],1),uv=np.concatenate(uv).astype('f4'),l=L.reshape(-1,2),t=A(tt,'f4')[per],m=A(mi)[P],o=A(ob)[P],tri=T.reshape(-1,3)); ob_.select_set(False)
    q=L.reshape(-1,2)[T].reshape(-1,3,2); a,b=q[:,1]-q[:,0],q[:,2]-q[:,0]; print(name,'tri',len(P),'uv cover',round(float(np.abs(a[:,0]*b[:,1]-a[:,1]*b[:,0]).sum()/2),3))
bake(R,'room',60,.0007,2048); bake(S,'seat',80,.006,204)
np.savez(f'{OUT}/lights.npz',sconce=A(SC),pend=A(PEND),down=A(DOWN),foot=A(FOOT),vest=A(VS))
