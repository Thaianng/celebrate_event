import { Data3DTexture, RedFormat, LinearFilter, RepeatWrapping } from 'three'
// Khối GLSL dùng chung: nhiễu (tính sẵn trong ảnh 3D 64³), hệ tiếp tuyến khớp bake.cpp, nhung có lông tơ
const d = new Uint8Array(64 ** 3); let sd = 4711; for (let i = 0; i < d.length; i++) { sd = sd * 16807 % 2147483647; d[i] = sd / 2147483647 * 256 }
const tx = new Data3DTexture(d, 64, 64, 64); tx.format = RedFormat; tx.minFilter = tx.magFilter = LinearFilter; tx.wrapS = tx.wrapT = tx.wrapR = RepeatWrapping; tx.unpackAlignment = 1; tx.needsUpdate = true
export const NH = { value: tx }
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D; uniform sampler3D nhieu;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(nhieu,(i+f+.5)/64.,0.).r;}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3+1.3)*.08;}
void nenRNM(vec3 n,out vec3 b0,out vec3 b1,out vec3 b2){vec3 u=abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0),t=normalize(cross(u,n)),w=cross(n,t);b0=t*.81649658+n*.57735027;b1=t*-.40824829+w*.70710678+n*.57735027;b2=t*-.40824829-w*.70710678+n*.57735027;}
float dGGX(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.14159*d*d);}
float vis(float nl,float nv,float r){float k=(r+1.);k=k*k*.125;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
float dTo(float nh,float r){float i=1./r,s=max(1.-nh*nh,.0078);return (2.+i)*pow(s,i*.5)*.1592;}
// nhung: sợi đứng nên nhìn thẳng thì tối, nhìn xiên thì tơ bắt sáng; chiều vuốt khác nhau từng mảng
vec3 nhung(vec3 mau,vec3 to,vec3 N,vec3 Vv,vec3 L,vec3 E,float cung){float nv=clamp(dot(N,Vv),0.,1.),nl=clamp(dot(N,L),0.,1.);vec3 H=normalize(L+Vv);float g=1.-nv;
 return mau*E*(.35+.65*g)/3.14159+to*E*(g*g*.34+dTo(clamp(dot(N,H),0.,1.),.42)*(.3+.7*nl)*.30*cung);}
`
export const VAN = /* glsl */`
// bản đồ vân bề mặt đặt theo đạo hàm màn hình, không cần tiếp tuyến trong lưới
vec3 van(vec3 n,vec3 p,vec2 uv,vec2 m){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 x=cross(b,n),y=cross(n,a),T=x*c.x+y*d.x,B=x*c.y+y*d.y;float k=max(dot(T,T),dot(B,B));if(k<1e-20)return n;k=inversesqrt(k);return normalize(T*k*m.x+B*k*m.y+n);}
`
