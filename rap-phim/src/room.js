import * as T from 'three'
import { COMMON, VAN, NH } from './glsl.js'
const TL = new T.TextureLoader()
export const M = 'wood plaster carpet velvet fabric leather brass stage dark'.split(' ')
export const HANG = 10, GHE_Z = i => -4.2 + i, GHE_X = j => (j - 4.5) * .58, san = z => Math.max(0, (Math.min(z, 9) + 5.5) * .075)
// mỗi vật liệu: cỡ ảnh theo mét, nhuộm màu, độ nhám [nhân, cộng], độ nổi vân
const VL = {
  wood: { s: 1.25, c: [.30, .20, .155], r: [.75, -.13], n: 1.6 }, plaster: { s: 1.7, c: [1.5, 1.32, 1.12], r: [1, 0], n: .9 }, carpet: { s: .62, c: [1.75, .82, .95], r: [1, .1], n: 1.7 },
  velvet: { s: .3, c: [.028, .085, .072], r: [1, 0], n: .9 }, fabric: { s: .5, c: [.72, .64, .47], r: [1, 0], n: 2.4 }, leather: { s: .42, c: [.82, .62, 2.6], r: [.55, -.06], n: 1.9 },
  brass: { s: .7, c: [.62, .42, .19], r: [.45, .06], n: .25, tex: 'plaster' }, stage: { s: 2.1, c: [.46, .4, .42], r: [1.2, .12], n: 1 }, dark: { s: .4, c: [.03, .028, .026], r: [.6, .1], n: .8, tex: 'leather' } }
export const U = { // số đo ánh sáng dùng chung cho cả phòng
  den: { value: new T.Vector4(1, 1, 1, 0) }, sac: { value: [0, 1, 2, 3].map(() => new T.Color(1, 1, 1)) }, env: { value: null }, envK: { value: 1 }, bk: { value: new T.Vector3(1.6, 1.4, 1.6) } }
const VS = /* glsl */`
in vec4 nt; in vec2 luv;
#ifdef GHE
in vec3 iP; in vec3 iT;
#endif
out vec3 P,N; out vec2 vU,vL; out float vT,vId;
uniform float gap;
void main(){ vec3 p=position,n=nt.xyz; vL=luv; vId=0.;
#ifdef GHE
 #ifdef NGOI
 float a=iT.z>.5?gap:1.3963; float c=cos(a),s=sin(a); p.yz=mat2(c,s,-s,c)*p.yz+vec2(.43,.13); n.yz=mat2(c,s,-s,c)*n.yz;
 #endif
 p+=iP; vL=(luv+iT.xy)/10.; vId=iT.x*7.3+iT.y*3.1;
#endif
 vec4 w=modelMatrix*vec4(p,1.); P=w.xyz; N=mat3(modelMatrix)*n; vU=uv; vT=nt.w; gl_Position=projectionMatrix*viewMatrix*w; }`
const FS = /* glsl */`
${COMMON}${VAN}
in vec3 P,N; in vec2 vU,vL; in float vT,vId; layout(location=0) out vec4 o;
uniform sampler2D s0,s1,s2,s3,m0,m1,m2,m3,cT,nT; uniform samplerCube env; uniform vec4 den,thang; uniform vec3 sac[4],nhuom,bk; uniform vec4 vl; uniform float noi,envK;
void main(){
 vec3 n=normalize(N),Vv=normalize(cameraPosition-P); vec2 uv=vU*vl.x+vId*.37; vec3 nr=texture(nT,uv).xyz,c=texture(cT,uv).rgb;
#ifndef LONTRON
 vec2 u2=vec2(vU.y,-vU.x)*vl.x*.71+.33; float tron=smoothstep(.35,.65,vn(vec3(vU*1.7,vId)));   // xoay và trộn hai lần lát để mắt không bắt được ô lặp
 #ifndef VAN
 nr=mix(nr,texture(nT,u2).xyz,tron); c=mix(c,texture(cT,u2).rgb,tron);
 #endif
#endif
 float g1=fbm(P*1.1+3.),g2=fbm(P*7.+vId),nh=clamp(nr.z*vl.y+vl.z,.08,1.);
 vec3 nd=van(n,P,uv,(nr.xy*2.-1.)*noi);
#ifdef NHUNG
 vec3 vuot=vec3(vn(P*9.+vId)-.5,vn(P*9.+19.+vId)-.5,vn(P*9.+37.)-.5)*.42+vec3(vn(P*31.)-.5,vn(P*31.+5.)-.5,vn(P*31.+9.)-.5)*.22; nd=normalize(nd+vuot);
#endif
 vec3 b0,b1,b2; nenRNM(n,b0,b1,b2); vec3 w=max(vec3(dot(nd,b0),dot(nd,b1),dot(nd,b2)),0.); w*=w; w/=w.x+w.y+w.z+1e-4;
 vec3 L0=texture(s0,vL).rgb,L1=texture(s1,vL).rgb,L2=texture(s2,vL).rgb,L3=texture(s3,vL).rgb; vec4 K=den*thang; L0*=L0*K.x;L1*=L1*K.y;L2*=L2*K.z;L3*=L3*K.w;
 vec3 c0=texture(m0,vL).rgb*3.2*sac[0],c1=texture(m1,vL).rgb*3.2*sac[1],c2=texture(m2,vL).rgb*3.2*sac[2],c3=texture(m3,vL).rgb*3.2*sac[3];
 vec3 E=c0*dot(L0,w)+c1*dot(L1,w)+c2*dot(L2,w)+c3*dot(L3,w);
 vec3 S=L0+L1+L2+L3; vec3 D=b0*S.x+b1*S.y+b2*S.z; float tong=S.x+S.y+S.z+1e-6,tap=clamp((length(D)/tong-.577)/.42,0.,1.); D=normalize(D+n*1e-5);
 float nv=clamp(dot(nd,Vv),.02,1.),ndl=clamp(dot(nd,D),0.,1.);
#ifdef NHUNG
 vec3 mau=nhuom*(.72+.56*g2)*(.6+.9*dot(c,vec3(.8,.1,.1))/.43); vec3 r=nhung(mau,nhuom*2.1+.012,nd,Vv,D,E,.5+tap); 
#else
 #ifdef VAI
 vec3 mau=c*nhuom*vT*2.*mix(.93,1.06,g1);
#else
 vec3 mau=c*nhuom*vT*2.*mix(.74,1.2,g1)*mix(.9,1.1,g2);
#endif
 #ifdef KIMLOAI
 float xin=smoothstep(.42,.75,g2*.6+c.g*1.1); nh=clamp(nh+xin*.28,.12,.9); vec3 F0=nhuom*vT*2.*mix(1.,.42,xin); mau=F0*.06;
 #else
 vec3 F0=vec3(.04); nh=clamp(nh+(g2-.5)*.22,.1,1.);
 #endif
 vec3 H=normalize(D+Vv); float nr2=clamp(nh+(1.-tap)*.35,.12,1.); vec3 F=F0+(max(vec3(1.-nh),F0)-F0)*pow(1.-nv,5.);
 vec3 sp=F*dGGX(clamp(dot(nd,H),0.,1.),nr2)*vis(ndl,nv,nr2)*E*tap;
 float che=clamp(dot(E,vec3(.3,.6,.1))*1.4,0.,1.); vec3 R=reflect(-Vv,nd); sp+=textureLod(env,R,nh*6.5).rgb*envK*F*che;
 vec3 r=mau*E/3.14159+sp;
 #ifdef THAM
 r+=mau*E*pow(1.-nv,3.)*.25;
 #endif
#endif
 o=vec4(r,1.); }`
const tai = (u, srgb) => new Promise((ok, no) => TL.load(u, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; ok(t) }, undefined, () => no(Error('Không tải được ' + u))))
const taiS = u => new Promise((ok, no) => TL.load(u, t => { t.flipY = false; t.anisotropy = 4; ok(t) }, undefined, () => no(Error('Không tải được ' + u))))
export async function dungPhong(scene, B, bao = () => {}) {
  let xong = 0; const dem = p => p.then(v => (bao(++xong / 33), v))
  const J = u => fetch(B + u).then(r => r.ok ? r.json() : Promise.reject(Error('Không tải được ' + u)))
  const luoi = fetch(B + 'rap.bin').then(async r => { if (!r.ok) throw Error('Không tải được rap.bin'); return new Response(new Blob([await r.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() })
  const anh = {}, sang = {}
  const [buf, den, thang] = await Promise.all([dem(luoi), J('tex/den.json'), J('tex/thang.json'), ...'wood plaster carpet velvet fabric leather stage'.split(' ').flatMap(k => [dem(tai(`${B}tex/${k}_c.webp`, 1)).then(t => anh[k + 'c'] = t), dem(tai(`${B}tex/${k}_n.webp`)).then(t => anh[k + 'n'] = t)]),
    ...[0, 1].flatMap(q => [0, 1, 2, 3].flatMap(g => ['s', 'm'].map(k => dem(taiS(`${B}tex/${k}${q}${g}.webp`)).then(t => sang[k + q + g] = t))))])
  const hl = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at0 = 4 + hl
  const n = HANG * 10, iP = new Float32Array(n * 3), iT = new Float32Array(n * 3)
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const k = (9 - i) * 10 + j; iP.set([GHE_X(j), san(GHE_Z(i)), GHE_Z(i)], k * 3); iT.set([j, i, i == 5 && j == 5 ? 1 : 0], k * 3) }
  const aP = new T.InstancedBufferAttribute(iP, 3), aT = new T.InstancedBufferAttribute(iT, 3), gap = { value: 1.3963 }, cua = [0, 1].map(k => { const g = new T.Group(); g.position.set(k ? 4.5 : 2.9, 0, 9.1); scene.add(g); return g })
  for (const h of head) {
    const ghe = h.f == 'seat', q = ghe ? 1 : 0, ten = M[h.m], v = VL[ten], a = at0 + h.at, g = ghe ? new T.InstancedBufferGeometry() : new T.BufferGeometry(), tx = v.tex ?? ten
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(buf, a, h.nv * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(buf, a + h.nv * 12, h.nv * 2), 2)); g.setAttribute('luv', new T.BufferAttribute(new Uint16Array(buf, a + h.nv * 20, h.nv * 2), 2, true)); g.setAttribute('nt', new T.BufferAttribute(new Int8Array(buf, a + h.nv * 24, h.nv * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(buf, a + h.nv * 28, h.ni), 1))
    if (ghe) { g.instanceCount = n; g.setAttribute('iP', aP); g.setAttribute('iT', aT) }
    const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, defines: { ...(ghe && { GHE: 1 }), ...(ghe && h.o == 1 && { NGOI: 1 }), ...(ten == 'velvet' && { NHUNG: 1 }), ...(ten == 'brass' && { KIMLOAI: 1 }), ...(ten == 'carpet' && { THAM: 1 }), ...(ten == 'fabric' && { VAI: 1 }), ...((ten == 'wood' || ten == 'stage' || ten == 'fabric') && { VAN: 1 }) },
      uniforms: { ...Object.fromEntries([0, 1, 2, 3].flatMap(i => [['s' + i, { value: sang['s' + q + i] }], ['m' + i, { value: sang['m' + q + i] }]])), cT: { value: anh[tx + 'c'] }, nT: { value: anh[tx + 'n'] }, thang: { value: new T.Vector4(...[0, 1, 2, 3].map(i => thang[`${q}${i}`] * (q && i == 2 ? 5 : 1))) }, vl: { value: new T.Vector4(1 / v.s, ...v.r, 0) }, noi: { value: v.n }, nhuom: { value: new T.Vector3(...v.c) }, gap, nhieu: NH, den: U.den, sac: U.sac, env: U.env, envK: U.envK, bk: U.bk } })
    const me = new T.Mesh(g, m); me.name = ten + (ghe ? '-ghe' : ''); if (ghe) { me.frustumCulled = false; me.renderOrder = -1 }
    if (!ghe && h.o) { g.translate(-cua[h.o - 1].position.x, 0, -9.1); cua[h.o - 1].add(me) } else scene.add(me)
  }
  return { den, cua, gap, anh }
}
