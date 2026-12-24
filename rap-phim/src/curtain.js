import * as T from 'three'
import { COMMON, VAN, NH } from './glsl.js'
// Màn nhung: mỗi nếp là một dây treo có khối lượng, tính trước cả lần mở để hình luôn mượt và tua được tới giây bất kỳ.
const NP = 15, K = 18, H = 4.78, TOP = 5.42, Z0 = -7.62, D = .3, DMIN = .098, FPS = 40
export const MO = 9.2 // số giây kéo màn
const em = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10) }
export function dungMan(scene, U, anh, den) {
  const NF = Math.round(FPS * 17), W = NP + 1, all = new Float32Array(NF * 2 * W * (K + 1) * 2), rnd = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(77)
  // --- vật lý dây treo: sức căng do trọng lượng, cản khí, nếp kéo nếp
  for (let s = 0; s < 2; s++) {
    const home = Array.from({ length: W }, (_, i) => (i - .35 + (i && i < NP ? (rnd() - .5) * .22 : 0)) * D), x = [], z = [], vx = [], vz = [], m = Array.from({ length: W }, () => .85 + rnd() * .4), h = H / K, dt = 1 / 600
    for (let i = 0; i < W; i++) { x.push(new Float64Array(K + 1).fill(home[i])); z.push(new Float64Array(K + 1)); vx.push(new Float64Array(K + 1)); vz.push(new Float64Array(K + 1)) }
    const dau = t => { const p = -.35 * D + em(s ? .12 : 0, MO + (s ? .15 : 0), t) * (NP * D * .985 - NP * DMIN); return i => { const a = home[i], b = p + i * DMIN, k = .05, q = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + q * q * k * .25 } }
    let sub = 0
    for (let f = 0; f < NF; f++) {
      for (let q = 0; q < 600 / FPS; q++, sub++) {
        const t = sub * dt, tr = dau(t), gio = t < .3 ? 0 : 1
        for (let i = 0; i < W; i++) { const nx = tr(i); vx[i][0] = (nx - x[i][0]) / dt; x[i][0] = nx }
        for (let i = 0; i < W; i++) for (let k = 1; k <= K; k++) {
          const c = (K - k + .5) * 9.8 / h, c1 = (K - k + 1.5) * 9.8 / h, dn = k < K, X = x[i], Zz = z[i]
          let ax = c1 * (X[k - 1] - X[k]) + (dn ? c * (X[k + 1] - X[k]) : 0), az = c1 * (Zz[k - 1] - Zz[k]) + (dn ? c * (Zz[k + 1] - Zz[k]) : 0)
          for (const j of [i - 1, i + 1]) if (j >= 0 && j < W) { const d = x[j][k] - X[k], ad = Math.abs(d), sg = Math.sign(j - i); ax += (d * sg < DMIN * .85 ? (d * sg - DMIN * .85) * sg * 260 : 0) + (ad > .4 ? (ad - .4) * sg * 160 : 0) + (vx[j][k] - vx[i][k]) * 1.6; az += (z[j][k] - Zz[k]) * 9 + (vz[j][k] - vz[i][k]) * .8 }
          const v = vx[i][k]; ax -= (v * .75 + v * Math.abs(v) * .5) / m[i]; az -= (vz[i][k] * .8) / m[i]; az += gio * Math.abs(v) * v * Math.sin(i * 1.7 + k * .35) * 1.1 / m[i]
          vx[i][k] += ax * dt; vz[i][k] += az * dt
        }
        for (let i = 0; i < W; i++) for (let k = 1; k <= K; k++) { x[i][k] += vx[i][k] * dt; z[i][k] += vz[i][k] * dt }
      }
      for (let k = 0; k <= K; k++) for (let i = 0; i < W; i++) { const o = (((f * 2 + s) * (K + 1) + k) * W + i) * 2; all[o] = x[i][k]; all[o + 1] = z[i][k] }
    }
  }
  const size = 2 * W * (K + 1) * 2, tex = new T.DataTexture(new Float32Array(size), W, (K + 1) * 2, T.RGFormat, T.FloatType); tex.needsUpdate = true
  const NX = NP * 26, NY = 72, g = new T.BufferGeometry(), v = [], ix = []
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) v.push(i / NX, j / NY, 0)
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; ix.push(a, b, a + 1, a + 1, b, b + 1) }
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix)
  const u = { D: { value: tex }, ben: { value: 0 }, t: { value: 0 }, nhieu: NH, nT: { value: anh.velvetn }, cT: { value: anh.velvetc }, den: U.den, sac: U.sac, chan: { value: Array.from({ length: 9 }, (_, i) => { const d = den.chan.filter(d => d[1] < 2)[i]; return new T.Vector4(d[0], d[1], d[2], d[3]) }) } }
  const mat = b => new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { ...u, ben: { value: b } }, vertexShader: /* glsl */`
${COMMON}
uniform sampler2D D; uniform float ben,t; out vec3 P,N; out vec2 F; out float sau,ep;
#define W ${W}
#define KK ${K}
vec2 nut(int i,int k){return texelFetch(D,ivec2(clamp(i,0,W-1),clamp(k,0,KK)+int(ben)*(KK+1)),0).xy;}
vec2 cr(vec2 a,vec2 b,vec2 c,vec2 d,float t){return .5*((2.*b)+(-a+c)*t+(2.*a-5.*b+4.*c-d)*t*t+(-a+3.*b-3.*c+d)*t*t*t);}
vec2 hang(float s,int k){int i=int(floor(s));float f=s-float(i);return cr(nut(i-1,k),nut(i,k),nut(i+1,k),nut(i+2,k),f);}
vec2 day(float s,float v){float y=v*float(KK);int k=int(floor(y));return cr(hang(s,k-1),hang(s,k),hang(s,k+1),hang(s,k+2),y-float(k));}
vec3 vai(vec2 q,out float dep,out float d){ float s=q.x*float(W-1),v=q.y; s+=.17*sin(v*2.1+ben*3.+floor(s)*0.)*smoothstep(.05,.6,v)*(vn(vec3(s*.6,v*1.6,ben*9.))-.5)*2.;
 s=clamp(s,0.,float(W-1)); vec2 c=day(s,v); d=max(.03,(day(min(s+.5,float(W-1)),v).x-day(max(s-.5,0.),v).x)/(min(s+.5,float(W-1))-max(s-.5,0.)));
 float id=vn(vec3(s*.9+40.*ben,v*.8,3.)),w0=.56*(.8+.42*id),a=.25*sqrt(max(w0*w0-d*d,.01)); a*=mix(.62,1.,smoothstep(0.,.12,v))*mix(1.,1.12,v);
 float nep=smoothstep(.5,.0,v)*.35,ph=6.2831853*s+.8*sin(v*2.6+s*1.9+ben)*smoothstep(.1,1.,v);
 float cs=cos(ph),sn=sin(ph); dep=cs; float om=clamp(1.-d/.3,0.,1.);
 float x=c.x+a*(.16+.34*om)*sin(2.*ph)*-.5*mix(1.,.5,v), z=c.y+a*(cs+.16*cos(2.*ph+1.+id*3.)+nep*.2*cos(3.*ph));
 z+=.018*sin(ph*2.+v*9.+id*20.)*smoothstep(.2,.9,v); // nếp phụ dồn về phía gấu
 z+=.012*sin(t*.55+s*.7)*v*v+.008*sin(t*.93+s*1.9+2.)*v*v;
 float gau=smoothstep(.985,1.,v)*.012*sin(ph*3.); return vec3(ben>.5?-x:x,${TOP}-v*${H}*(1.-.0025*id)+gau,${Z0}+z+(ben>.5?.0:.07)*(1.-smoothstep(0.,2.5,s))); }
void main(){ float a,b,c; vec2 q=position.xy,e=vec2(.0009,.004); P=vai(q,sau,ep); vec3 X=vai(q+vec2(e.x,0),a,b)-vai(q-vec2(e.x,0),a,b),Y=vai(q+vec2(0,e.y),a,b)-vai(q-vec2(0,e.y),a,b); N=normalize(cross(X,Y)); if(N.z<0.&&abs(N.z)>.0)N=ben>.5?N:N; F=vec2(q.x*8.3,q.y*${H}); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`, fragmentShader: /* glsl */`
${COMMON}${VAN}
in vec3 P,N; in vec2 F; in float sau,ep; layout(location=0) out vec4 o; uniform sampler2D nT,cT; uniform vec4 den,chan[9]; uniform vec3 sac[4];
void main(){ vec3 n=normalize(N),Vv=normalize(cameraPosition-P); if(dot(n,Vv)<0.)n=-n;
 vec2 uv=F/.31; vec3 nr=texture(nT,uv).xyz; vec3 nd=van(n,P,uv,(nr.xy*2.-1.)*1.1);
 vec3 q=vec3(F*vec2(1.,.55),1.); float m1=fbm(q*3.1),m2=fbm(q*vec3(17.,8.,1.)); // vệt tuyết nhung bị vuốt và vệt bạc do treo lâu
 nd=normalize(nd+vec3(vn(q*11.)-.5,vn(q*11.+7.)-.5,0.)*.34+vec3(vn(q*37.)-.5,vn(q*37.+3.)-.5,0.)*.2);
 float ho=smoothstep(-1.15,.75,sau),ao=mix(.05,1.,ho*ho); vec3 mau=vec3(.155,.0075,.0105)*mix(.65,1.3,m1)*(.75+.5*m2),to=vec3(.62,.05,.052)*mix(.7,1.25,m2)*mix(.8,1.1,nr.z);
 vec3 r=vec3(0);
 for(int i=0;i<9;i++){vec3 l=chan[i].xyz-P;float d=length(l);l/=d; float len=max(.0,-l.z*0.+1.),hd=clamp(l.y*-1.*.6+.75,0.,1.); float ke=mix(1.,ho,clamp(abs(l.x)*1.6,0.,1.)); vec3 E=vec3(1.,.55,.235)*chan[i].w*hd*(.12+.88*clamp(dot(nd,l),0.,1.))/(d*d+.05); r+=nhung(mau,to,nd,Vv,l,E*ke*ao,1.)*den.z*sac[2];}
 float cao=(P.y-.78)/4.7; vec3 lh=normalize(vec3(-P.x*.08,.42,1.)); vec3 Eh=vec3(1.,.63,.34)*(.34+.22*cao)*(.35+.65*clamp(dot(nd,lh),0.,1.))*(1.-.35*abs(P.x)/4.4); r+=nhung(mau,to,nd,Vv,lh,Eh*ao,.7)*den.x*sac[0];
 vec3 la=normalize(vec3(-P.x*.4,-.2,-.6)); r+=nhung(mau,to,nd,Vv,la,vec3(.32)*ao*smoothstep(.0,.3,1.),.5)*den.w*sac[3]*.55; // ánh phim liếm mép màn
 r*=1.-.45*smoothstep(4.35,5.35,P.y); o=vec4(r,1.); }` })
  const me = [0, 1].map(b => { const x = new T.Mesh(g, mat(b)); x.frustumCulled = false; scene.add(x); return x })
  const dat = tex.image.data
  return (tMo, t) => { u.t.value = t; for (const x of me) x.material.uniforms.t.value = t; const f = Math.min(NF - 1.001, Math.max(0, tMo * FPS)), i = Math.floor(f), k = f - i, a = i * size, b = a + size; for (let j = 0; j < size; j++) dat[j] = all[a + j] * (1 - k) + all[b + j] * k; tex.needsUpdate = true }
}
