// Dựng cảnh. Vân bề mặt là ảnh quét thật (Poly Haven, CC0); mọi vật liệu dùng chung đoạn GLSL LUM
// để sáng dần theo dòng điện, nhận ánh sáng CÓ HƯỚNG từ dây đèn, và hiện ra theo bán kính sóng xung kích.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { TREE, TAU, OUT, N, SEAT, T, at, cord, drape, ground, headS, lerp, noise, rng, samples, smooth, spiral, surf, vOf, waveT } from './film.js'
const TEX = import.meta.glob('./tex/*.webp', { eager: true, import: 'default', query: '?url' })
const { sin, cos, PI, max, min, hypot, ceil, floor, abs, sign } = Math
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h), A = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n)

export const U = Object.fromEntries(Object.entries({
  uTime: 0, uFilm: 0, uHead: -1, uHeadS: -1, uHeadI: 0, uHeadPos: V(), uLights: 1, uTree: 0, uWave: 0, uWaveI: 0, uStar: 0, uStage: 1, uLamp: new THREE.Vector4(), uPx: 800, uDpr: 1, tSnow: null, tDrift: null, tDriftH: null, tAO: null, tFoot: null, tSky: null,
}).map(([k, value]) => [k, { value }]))

const f = x => Number(x).toFixed(4)
const LUM = `
uniform float uTime,uFilm,uHead,uHeadI,uLights,uTree,uWave,uWaveI,uStage,uStar; uniform vec3 uHeadPos; uniform vec4 uLamp; varying vec3 vWp;
float h1(float n){return fract(sin(n*91.7)*43758.55);}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float waveD(vec3 p){return distance(p,vec3(0.,.5,0.));}
float reveal(vec3 p){return 1.-smoothstep(uWave-(3.+uWave*.12),uWave,waveD(p));}
float band(vec3 p){float w=1.6+uWave*.07;float d=(waveD(p)-uWave+w)/w;return uWaveI*exp(-d*d)*step(.5,uWave);}
vec3 bulbCol(float i){float k=mod(i,6.);return k<.5?vec3(1.,.13,.06):k<1.5?vec3(1.,.6,.25):k<2.5?vec3(1.,.4,.05):k<3.5?vec3(1.,.6,.25):k<4.5?vec3(.1,.58,.4):vec3(1.,.6,.25);}
vec3 gSpec=vec3(0.),gR=vec3(0.,1.,0.);float gPow=0.;
// Ánh sáng của 4 bóng đèn gần nhất trên hai vòng dây kề bên, có tính góc chiếu tới bề mặt n
vec3 strings(vec3 p,vec3 n,float wrap){
  float r=length(p.xz),a=(atan(p.z,p.x)-${f(TREE.th0)})/${f(TAU)},q=(p.y+.12-${f(TREE.y0)})/${f(TREE.y1 - TREE.y0)}*${f(TREE.turns)}-a;vec3 c=vec3(0.),rd=vec3(p.x,0.,p.z)/max(r,.01),td=vec3(-rd.z,0.,rd.x);
  for(int i=0;i<2;i++){float v=(floor(q)+float(i)+a)/${f(TREE.turns)};if(v<0.||v>1.)continue;
    float s=${f(TAU * TREE.turns)}*(${f(TREE.r0)}*v-${f((TREE.r0 - TREE.r1) / 2)}*v*v)/${f(TREE.gap)}-.5,on=1.-smoothstep(uHead-.004,uHead,v);
    float dy=mix(${f(TREE.y0)},${f(TREE.y1)},v)-.12-p.y,dr=mix(${f(TREE.r0)},${f(TREE.r1)},v)+.12-r;
    for(int j=0;j<2;j++){float b=floor(s)+float(j),dx=(b-s)*${f(TREE.gap)};vec3 L=td*dx+vec3(0.,dy,0.)+rd*dr;float d=dot(L,L),l=sqrt(d)+.01,tw=.88+.12*sin(uTime*1.7+b*2.1);
      vec3 k=on*tw*bulbCol(b)*(1.-abs(b-s));c+=k*(4.6/(1.+3.*d)/(1.+.22*d))*clamp((dot(n,L)/l+wrap)/(1.+wrap),0.,1.);
      if(gPow>0.)gSpec+=k*pow(max(0.,dot(gR,L/l)),gPow)*9./(1.+.25*d);}}
  gSpec*=uLights;return c*uLights;}
vec3 headGlow(vec3 p,vec3 n){vec3 d=uHeadPos-p;float q=dot(d,d),nl=clamp((dot(n,d)/(sqrt(q)+.01)+.35)/1.35,0.,1.);return uHeadI*(vec3(.5,.8,1.)*1.5/(.6+.6*q)+vec3(.55,.62,.8)*.5/(1.+.05*q))*nl;}
// Quầng ấm của dây đèn viền quanh tấm thiệp được gửi
vec3 lampGlow(vec3 p,vec3 n){vec3 d=uLamp.xyz-p;float q=dot(d,d);return vec3(1.,.6,.27)*uLamp.w*uLights*clamp((dot(n,d)/(sqrt(q)+.01)+.4)/1.4,0.,1.)*2.2/(1.3+q+.12*q*q);}
// Cả cây như một cột sáng ấm, hắt ra mặt tuyết và lên quà
vec3 pool(vec3 p,vec3 n,float wrap){vec3 L=normalize(vec3(-p.x,max(1.5,4.6-p.y*.4),-p.z));return vec3(1.,.55,.24)*uTree*1.5/(1.+dot(p.xz,p.xz)*.0085+pow(dot(p.xz,p.xz)*.0028,2.))*(1.-smoothstep(5.,15.,p.y))*clamp((dot(n,L)+wrap)/(1.+wrap),0.,1.);}
`
const SNOWN = `uniform sampler2D tSnow,tDrift,tDriftH;vec3 tn(sampler2D t,vec2 u){vec3 q=texture2D(t,u).xyz*2.-1.;return vec3(q.x,0.,-q.y);}
vec3 snowN(vec3 n,vec3 p,float k){vec2 u=abs(n.y)>.5?p.xz:p.xy+p.zy;return normalize(n+tn(tSnow,u*.46)*.95*k+tn(tSnow,u.yx*1.31+.3)*.5*k);}`
// Gắn LUM vào vật liệu có sẵn. albedo/normal/add/vert là GLSL chèn thêm; stage: thấy được lúc mở đầu; gloss: độ gắt của đốm sáng
// Dây đèn đom đóm quấn quanh mép thiệp: bóng thuỷ tinh nhỏ trên dây đồng xanh, sáng dần từ một góc
export const fairy = (w, h, y, zOf) => {
  const g = new THREE.Group(), uLit = { value: 0 }, n = 46, hw = w / 2 + .07, hh = h / 2 + .07, per = 4 * (hw + hh)
  const at = d => { d = (d % 1 + 1) % 1 * per; let x, v; if (d < 2 * hw) { x = d - hw; v = hh } else if ((d -= 2 * hw) < 2 * hh) { x = hw; v = hh - d } else if ((d -= 2 * hh) < 2 * hw) { x = hw - d; v = -hh } else { x = -hw; v = d - 2 * hw - hh } const j = d * 9 + x * 3; return V(x + .022 * sin(j), y + v + .024 * cos(j * 1.3), zOf(x) + .03 + .02 * sin(j * .8)) }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 96 }, (_, i) => at(i / 96)), true), 260, .0085, 5, true), lum(new THREE.MeshStandardMaterial({ color: '#2c5a3a', roughness: .45 }))))
  const b = new THREE.SphereGeometry(.03, 10, 8).scale(1, 1.45, 1), c = V(0, y, 0), q = new THREE.Quaternion(), up = V(0, 1, 0), ms = Array.from({ length: n }, (_, i) => { const p = at((i + .25 * sin(i * 7)) / n), o = p.clone().sub(c).setZ(0).normalize().applyAxisAngle(V(0, 0, 1), sin(i * 5.1) * .8).setZ(.35 * sin(i * 3.7) + .3).normalize(); return new THREE.Matrix4().compose(p.addScaledVector(o, .035), q.setFromUnitVectors(up, o).clone(), V(1, 1, 1)) })
  b.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(ms.map((_, i) => i / n)), 1))
  const m = new THREE.InstancedMesh(b, new THREE.ShaderMaterial({ uniforms: { ...U, uLit },
    vertexShader: `${LUM} uniform float uPx;attribute float aK;varying vec3 vN,vE;varying float vK;void main(){vK=aK;vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float z=max(1.,distance(o,cameraPosition)*2.1/(uPx*.036));vec4 w=vec4(o+mat3(modelMatrix)*mat3(instanceMatrix)*position*z,1.);vWp=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vE=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${LUM} uniform float uLit;varying vec3 vN,vE;varying float vK;void main(){vec3 n=normalize(vN),e=normalize(vE);float f=max(0.,dot(n,e)),on=smoothstep(vK,vK+.04,uLit*1.05),tw=.78+.22*sin(uTime*(1.6+fract(vK*37.)*1.5)+vK*60.),sp=pow(max(0.,dot(reflect(-e,n),normalize(vec3(-.5,.7,.5)))),50.);
      gl_FragColor=vec4(uLights*on*tw*(vec3(1.,.5,.16)*(.9+1.3*f)+vec3(1.,.8,.5)*3.4*pow(f,2.5))+(vec3(.12,.09,.05)+pow(1.-f,3.)*.12+sp*.5)*reveal(vWp),1.);}` }), n)
  ms.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false; g.add(m); return { g, uLit }
}
export const lum = (mat, o = {}) => {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LUM}\n${o.vdef || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\n${o.uv || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz;`)
    if (o.pre !== undefined) s.vertexShader = 'invariant gl_Position;\n' + s.vertexShader
    if (o.pre) { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LUM}`).replace('#include <alphatest_fragment>', `float occ=1.;${o.albedo}\n#include <alphatest_fragment>\ngl_FragColor=vec4(0.);if(diffuseColor.a>-1.)return;`); return }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LUM}\n${o.snow ? SNOWN : ''}\n${o.fdef || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat occ=1.;${o.albedo || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nvec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);${o.snow ? `wn=snowN(wn,vWp,${f(o.snow)});normal=normalize((viewMatrix*vec4(wn,0.)).xyz);` : ''}\n${o.normal || ''}`)
      .replace('#include <opaque_fragment>', `
        ${o.flat ? 'vec3 wn=vec3(0.);' : ''}
        float rv=reveal(vWp);${o.stage ? `rv=max(rv,uStage*(1.-smoothstep(.7,1.7,distance(vWp,vec3(${f(OUT.x)},${f(OUT.y)},${f(OUT.z)})))));` : ''}
        ${o.gloss ? `gPow=${f(o.gloss)};gR=reflect(normalize(vWp-cameraPosition),wn);` : ''}
        vec3 sd=vec3(0.,25.,0.)-vWp;
        vec3 glow=strings(vWp,wn,${f(o.wrap ?? .3)})+headGlow(vWp,wn)+lampGlow(vWp,wn)*${f(o.lamp ?? 1)}+pool(vWp,wn,${f(o.wrap ?? .3)})*${f(o.pool ?? 1)}+vec3(1.,.5,.22)*uStar*1.3/(1.+.16*dot(sd,sd));
        outgoingLight=min(outgoingLight,vec3(3.))*rv*occ+diffuseColor.rgb*glow*occ+${o.gloss ? 'gSpec*mix(vec3(1.),diffuseColor.rgb,.35)*' + f(o.spec ?? 1) : 'vec3(0.)'}+vec3(.95,.9,.75)*band(vWp)*(.04+diffuseColor.rgb*.34);
        ${o.add || ''}
        float fog=1.-exp(-pow(max(0.,distance(vWp,cameraPosition)-22.)*.0066,1.6));
        outgoingLight=mix(outgoingLight,vec3(.052,.088,.105)*rv,fog*${f(o.fog ?? 1)});
        #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => JSON.stringify(o, (k, v) => k === 'uniforms' ? 0 : v)
  return mat
}
const std = (p, o) => lum(new THREE.MeshStandardMaterial(p), o)
const pts = (attrs, vert, frag, opt = {}) => {
  const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, attrs[k]); if (!attrs.position) g.setAttribute('position', A(new Float32Array(Object.values(attrs)[0].count * 3), 3))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: opt.normal ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `${LUM} uniform float uPx,uDpr; ${Object.entries(attrs).filter(([k]) => k !== 'position').map(([k, a]) => `attribute ${a.itemSize > 1 ? 'vec' + a.itemSize : 'float'} ${k};`).join('')} varying vec4 vC;
      void main(){vec3 p=position;float sz=1.;vC=vec4(1.);${vert} vWp=p;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(sz*uPx/max(.05,-mv.z),${f(opt.max || 200)}*uDpr);if(vC.a<=.002)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec4 vC; void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);if(d>1.)discard;${frag || 'float k=1.-d;gl_FragColor=vec4(vC.rgb,vC.a*k*k);'}}`,
  }))
  m.frustumCulled = false; return m
}
const canvasTex = (w, h, draw, srgb = true) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
const M4 = (p, e = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)), typeof s === 'number' ? V(s, s, s) : s)
const bake = (g, m, col = '#fff') => {
  g = g.index ? g.toNonIndexed() : g.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
  g.applyMatrix4(m); const c = C(col), n = g.attributes.position.count; if (!g.attributes.uv) g.setAttribute('uv', A(new Float32Array(n * 2), 2)); g.setAttribute('color', A(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g
}
const merged = (list, mat, shadow = true) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = shadow; m.receiveShadow = true; return m }
const inst = (g, mat, ms, cols) => { const m = new THREE.InstancedMesh(g, mat, ms.length); ms.forEach((x, i) => m.setMatrixAt(i, x)); cols?.forEach((c, i) => m.setColorAt(i, C(c))); m.frustumCulled = false; return m }
const boxUv = (g, k) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = abs(n.getX(i)), y = abs(n.getY(i)), z = abs(n.getZ(i)); y > x && y > z ? u.setXY(i, p.getX(i) * k, p.getZ(i) * k) : x > z ? u.setXY(i, p.getZ(i) * k, p.getY(i) * k) : u.setXY(i, p.getX(i) * k, p.getY(i) * k) } return g }

// Ống dây dọc theo danh sách điểm; aS = mét dọc dây, aA = góc quanh dây (để vẽ vải bện)
const tube = (pts, rad, qf, R = 8) => {
  const pos = [], nor = [], q = [], idx = [], n = pts.length, t = V(), s = V(), u = V(), Y = V(0, 1, 0)
  for (let i = 0; i < n; i++) {
    t.subVectors(pts[min(n - 1, i + 1)], pts[max(0, i - 1)]).normalize(); s.crossVectors(t, Y); if (s.lengthSq() < .02) s.set(-N.z, 0, N.x); s.normalize(); u.crossVectors(s, t)
    for (let j = 0; j <= R; j++) { const a = j / R * TAU, c = cos(a), d = sin(a), r = rad(i / n), nx = s.x * c + u.x * d, ny = s.y * c + u.y * d, nz = s.z * c + u.z * d; pos.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); nor.push(nx, ny, nz); q.push(qf(i), a) }
    if (i) for (let j = 0; j < R; j++) { const a = (i - 1) * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', A(pos, 3)); g.setAttribute('normal', A(nor, 3)); g.setAttribute('aS', A(q, 2)); g.setIndex(idx); return g
}
// Dải ruy băng dọc theo đường cong, bề ngang theo hướng side
const strip = (n, at, side, wid, notch = 0) => {
  const p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, c = at(t), s = side(t), w = wid(t); for (const o of [-1, 0, 1]) { const back = notch && i === n && o === 0 ? at(1 - notch) : c; p.push(back.x + s.x * o * w, back.y + s.y * o * w + (o ? 0 : .012), back.z + s.z * o * w); uv.push(t * 3, o * .5 + .5) } if (i) for (const j of [0, 1]) { const a = (i - 1) * 3 + j, b = a + 3; ix.push(a, b, a + 1, a + 1, b, b + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', A(p, 3)); g.setAttribute('uv', A(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}
const bow = r => {
  const L = []; for (const [n, len, up, wd, a0] of [[4, .78, .4, .17, .35], [4, .6, .62, .15, 1.13], [1, .1, 0, 0, 0]]) for (let i = 0; i < n; i++) {
    if (!wd) continue; const a = a0 + i * TAU / n + r(.2, -.2), c = cos(a), s = sin(a), l = len * r(1.12, .9), h = up * r(1.1, .9), tw = r(.35, -.35)
    L.push(strip(18, t => { const x = l * sin(t * PI) ** .85, y = .05 + h * (.55 * sin(t * PI) - .5 * sin(t * TAU)) * .8; return V(x * c, y, x * s) }, t => V(-s, tw * sin(t * PI), c), t => wd * (.32 + .68 * sin(t * PI) ** .6)))
  }
  for (const a of [.9, 3.7, 5.2]) { const c = cos(a), s = sin(a), l = r(1.05, .8); L.push(strip(14, t => V(c * l * t, .1 + .16 * sin(t * PI) - .1 * t + .03 * sin(t * 11), s * l * t), t => V(-s, .25 * sin(t * 6), c), t => .13 * (.5 + .5 * min(1, t * 4)), .1)) }
  const k = new THREE.SphereGeometry(.13, 12, 8); k.scale(1, .8, 1); k.translate(0, .1, 0); L.push(k); return mergeGeometries(L.map(g => { g = g.index ? g.toNonIndexed() : g; return g }))
}
// Lớp tuyết phủ trên một mặt phẳng a x b: dày ở giữa, mép tròn xệ xuống không đều
const cap = (a, b, th, seed, n = 20) => {
  const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-PI / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i), m = max(abs(u), abs(v)), nz = noise(u * 2.3 + seed, v * 2.3 + seed * 3), e = 1 + (noise(u * 3.1 + seed * 5, v * 3.1) - .5) * .16, su = sign(u) * abs(u) ** .8, sv = sign(v) * abs(v) ** .8
    const rim = smooth(1, .8, m), y = th * (.35 + .65 * Math.sqrt(max(0, 1 - m ** 5))) * (.7 + .6 * nz) - (1 - rim) * th * (.75 + .9 * noise(u * 5 + seed, v * 5)); p.setXYZ(i, su * a / 2 * (m > .8 ? e * 1.03 : 1), y, sv * b / 2 * (m > .8 ? e * 1.03 : 1))
  } g.computeVertexNormals(); return g
}

export const buildWorld = async (scene, renderer, small) => {
  const R = rng(20261224), rnd = (a = 1, b = 0) => b + (a - b) * R(), X = {}, W = { tex: X }, SNOW = '#e4ebf2'
  await Promise.all(Object.entries(TEX).map(async ([k, url]) => { const n = k.match(/([\w]+)\.webp/)[1], t = X[n] = await new THREE.TextureLoader().loadAsync(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!/_n$|_h$/.test(n)) t.colorSpace = THREE.SRGBColorSpace }))
  for (const k of ['bough', 'bough_n', 'far', 'far_n']) X[k].wrapS = X[k].wrapT = THREE.ClampToEdgeWrapping
  X.sky.generateMipmaps = false; X.sky.minFilter = THREE.LinearFilter; U.tSky.value = X.sky; U.tSnow.value = X.snow_n; U.tDrift.value = X.drift_n; U.tDriftH.value = X.drift_h

  // ---- Ánh sáng: trăng lạnh từ trước-trái, nền trời rất tối để giữ tương phản
  const moon = new THREE.DirectionalLight('#a8c4ff', 1.5); moon.position.set(-30, 40, 26); moon.castShadow = true
  moon.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(moon.shadow.camera, { left: -25, right: 25, top: 27, bottom: -20, near: 5, far: 110 }); moon.shadow.bias = -.0008; moon.shadow.normalBias = .05; moon.shadow.radius = 3
  scene.add(moon, moon.target, new THREE.HemisphereLight('#5b86a0', '#26333d', .62))
  const stage = W.stage = new THREE.PointLight('#ffe2bd', 5, 7, 1.8); stage.position.copy(OUT).add(V(-.35, 1.05, 1.1)); W.rim = new THREE.PointLight('#9cc4ff', 1.6, 5, 1.8); W.rim.position.copy(OUT).addScaledVector(N, 1.3).add(V(.3, .5, -.7)); scene.add(stage, W.rim)

  // ---- Bầu trời: ảnh chụp dải Ngân Hà, chân trời còn chút sáng ấm sau làng
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `${LUM} varying vec3 vD; void main(){vD=position/400.;vWp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${LUM} uniform sampler2D tSky;varying vec3 vD;
      void main(){vec3 d=normalize(vD);float y=max(0.,d.y+.02),w=smoothstep(.1,1.,dot(normalize(d.xz+1e-4),normalize(vec2(.3,-1.))));
      vec2 uv=vec2(fract(atan(d.x,-d.z)/6.28318+.665),1.-acos(clamp(d.y,-1.,1.))/3.14159*1.8618);vec3 ph=texture2D(tSky,uv).rgb;float l=dot(ph,vec3(.3,.5,.2));
      ph=mix(vec3(l),ph,.75);ph=pow(ph,vec3(1.55))*vec3(.56,.86,1.06)*1.55;
      vec3 c=mix(vec3(.2,.135,.09)*(.25+.95*w),vec3(.07,.105,.12),smoothstep(0.,.13,y));c=mix(c,vec3(.022,.05,.07),smoothstep(.08,.3,y));c=mix(c,ph+vec3(.002,.008,.014),smoothstep(.1,.34,y));
      vec3 g=d*170.,i=floor(g);float h=h3(i),s=step(.9982,h)*smoothstep(.42,.03,length(fract(g)-.5));c+=s*(.4+.6*sin(uTime*(.6+h1(h)*2.)+h*900.)*.5+.3)*vec3(.85,.93,1.)*.9*smoothstep(.12,.4,y);
      float e=110.+110.*y,rv=1.-smoothstep(uWave-46.,uWave,e),b=(e-uWave+16.)/16.;
      gl_FragColor=vec4(c*rv+vec3(.6,.9,1.)*exp(-b*b)*uWaveI*.09*step(40.,uWave),1.);}`,
  })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); W.sky = sky

  const gifts = [[1.4, 11, 2.5, 1.9, .3], [-6.9, 11.6, 2.3, 2.5, -.2], [-9.6, 8.6, 1.9, 1.5, .5], [4.1, 9.7, 1.7, 2.3, .8], [-.8, 9.3, 1.6, 1.2, -.4], [7.2, 7.6, 2.2, 1.6, .1], [9.6, 3.2, 1.9, 2, .7], [-9.9, 3.4, 2.1, 1.8, -.5], [3, 13.3, 1.3, 1, .9], [-8.6, 14.3, 1.4, 1.1, .2], [-7, -8, 2.2, 2, .4], [1, -11, 2.4, 1.7, .1], [8.5, -6, 2, 2.2, -.3], [-11, -3, 1.6, 1.3, .6], [11.6, 7.4, 1.4, 1.2, -.4]]
  // ---- Mặt tuyết: vân tuyết thật ở hai cỡ, dấu chân, rãnh dây điện, bóng tiếp xúc và bóng hắt từ cây
  {
    const S = 60, px = (n, v) => (v / S + .5) * n, ao = canvasTex(384, 384, (c, n) => {
      const k = n / S, img = [document.createElement('canvas'), document.createElement('canvas')].map(v => (v.width = v.height = n, v.getContext('2d'))); for (const q of img) { q.fillStyle = '#fff'; q.fillRect(0, 0, n, n) }
      const [a, b] = img, tr = a.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, 10.5 * k); tr.addColorStop(0, '#141414'); tr.addColorStop(.62, '#3a3a3a'); tr.addColorStop(.86, '#a8a8a8'); tr.addColorStop(1, '#fff'); a.fillStyle = tr; a.fillRect(0, 0, n, n)
      for (const [x, z, w, h, r] of [...gifts, [OUT.x - N.x * .28, OUT.z - N.z * .28, .5, 1.9, .73]]) {
        for (let i = 6; i >= 0; i--) { a.save(); a.translate(px(n, x), px(n, z)); a.rotate(-r); a.fillStyle = `rgba(20,24,30,${.17})`; const e = (w + i * .26) * k; a.fillRect(-e / 2, -e / 2, e, e); a.restore() }
        const d = hypot(x, z), ux = x / d, uz = z / d, len = d * h / (7.4 - h) * 1.1; for (let i = 0; i < 7; i++) { const s = 1 + i * .06, w0 = w * .56 * s, w1 = w0 * (1 + len / d); b.fillStyle = 'rgba(0,0,0,.26)'; b.beginPath(); for (const [o, l] of [[-w0, 0], [w0, 0], [w1, len * (.7 + i * .06)], [-w1, len * (.7 + i * .06)]]) b.lineTo(px(n, x + ux * l - uz * o), px(n, z + uz * l + ux * o)); b.fill() }
      }
      const da = a.getImageData(0, 0, n, n), db = b.getImageData(0, 0, n, n).data; for (let i = 0; i < db.length; i += 4) da.data[i + 1] = db[i]; c.putImageData(da, 0, 0)
    }, false), foot = canvasTex(2048, 2048, (c, n) => {
      const k = n / S; c.fillStyle = '#808080'; c.fillRect(0, 0, n, n)
      c.lineJoin = c.lineCap = 'round'; for (const [w, col] of [[.42, '#8e8e8e'], [.2, '#5a5a5a'], [.11, '#3c3c3c']]) { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); samples.forEach((p, i) => { if (i > 18 && i < 390) c.lineTo(px(n, p.x), px(n, p.z)) }); c.stroke() }
      const pr = (x, z, a, s) => { c.save(); c.translate(px(n, x), px(n, z)); c.rotate(a); c.scale(k, k); for (const [e, col] of [[.1, '#949494'], [.05, '#a0a0a0'], [0, '#404040']]) { c.fillStyle = col; c.beginPath(); c.ellipse(0, -.1 * s, .13 * s + e, .2 * s + e, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, .2 * s, .1 * s + e, .11 * s + e, 0, 0, 7); c.fill() } c.fillStyle = '#5c5c5c'; for (let i = 0; i < 4; i++) c.fillRect(-.09 * s, (-.23 + i * .075) * s, .18 * s, .025 * s); c.restore() }
      for (const [x0, z0, x1, z1, m, bx] of [[-13, 30, -4.2, 14.6, 20, 3], [-3.4, 14.4, 5, 15.8, 11, 1.2], [6.4, 15, 17, 30, 22, -2.5], [-10.5, 11, -17, 2, 14, 2]]) for (let i = 0; i < m; i++) { const t = i / m, a = Math.atan2(x1 - x0, -(z1 - z0)), b = bx * sin(t * PI), ox = cos(a) * (b + (i % 2 ? .24 : -.24)), oz = sin(a) * (b + (i % 2 ? .24 : -.24)); pr(lerp(x0, x1, t) + ox + rnd(.06, -.06), lerp(z0, z1, t) + oz + rnd(.06, -.06), a + rnd(.2, -.2) + (i % 2 ? .12 : -.12), 1.15) }
      for (let i = 0; i < 900; i++) { const a = rnd(TAU), r = 7 + 6 * R() ** 2, s = rnd(.13, .03); c.fillStyle = R() < .6 ? '#a6a6a6' : '#626262'; c.beginPath(); c.arc(px(n, cos(a) * r), px(n, sin(a) * r), s * k, 0, 7); c.fill() } // cục tuyết rơi từ cành
    }, false); for (const t of [ao, foot]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; ao.flipY = foot.flipY = false; ao.needsUpdate = foot.needsUpdate = true; U.tAO.value = ao; U.tFoot.value = foot
    const nr = 190, na = 260, pos = [], idx = []
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = 190 * (i / nr) ** 2, a = j / na * TAU, x = cos(a) * r, z = sin(a) * r; pos.push(x, ground(x, z), z) }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', A(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    const m = new THREE.Mesh(g, std({ color: SNOW, roughness: .86, envMapIntensity: .5 }, {
      pool: 0, wrap: .12, fdef: `${SNOWN} uniform sampler2D tAO,tFoot;float gW=1.;`, vert: 'transformed.y+=band(position)*(.9+uWave*.012);',
      albedo: `{float dh=texture2D(tDriftH,vWp.xz*.071).r;diffuseColor.rgb*=mix(vec3(.84,.9,1.),vec3(1.02),dh*.75+.25*n3(vWp*.8));}`,
      normal: `{vec2 q=vWp.xz;float vd=distance(vWp,cameraPosition),near=smoothstep(46.,8.,vd);vec3 d=tn(tDrift,q*.083)*.85+tn(tDrift,q.yx*.21+.37)*.55*smoothstep(90.,25.,vd)+(tn(tSnow,q*.43)*.95+tn(tSnow,q.yx*1.27)*.6)*near;
        vec2 u=q/${f(S)}+.5;float e=1./2048.,h0=texture2D(tFoot,u).r,hx=texture2D(tFoot,u+vec2(e,0.)).r,hz=texture2D(tFoot,u+vec2(0.,e)).r;d+=vec3(h0-hx,0.,h0-hz)*6.5;
        wn=normalize(wn+d);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);vec2 k=texture2D(tAO,u).rg;occ=mix(1.,k.r,.86)*(.72+.56*h0);gW=k.g;}`,
      add: `{vec3 w=pool(vWp,wn,.1)*3.4*gW*mix(1.,occ,.6);outgoingLight+=diffuseColor.rgb*w+vec3(.05,.022,.008)*uTree*gW/(1.+rrr(vWp)*.02);
        vec3 gp=vWp*vec3(13.,1.,13.);gp.y=0.;float h=h3(floor(gp)),vd=distance(vWp,cameraPosition),gl=step(.965,h)*smoothstep(.42,.06,length(fract(gp.xz)-.5))*pow(.5+.5*sin(h*700.+dot(normalize(cameraPosition-vWp),vec3(37.,19.,29.))*3.+uTime*.5),16.);outgoingLight+=gl*(vec3(.75,.9,1.1)*rv*.9+(glow+w)*2.6)*smoothstep(32.,5.,vd);}`,
    })); const obc = m.material.onBeforeCompile; m.material.onBeforeCompile = s => { obc(s); s.fragmentShader = s.fragmentShader.replace('float gW=1.;', 'float gW=1.;float rrr(vec3 p){return dot(p.xz,p.xz);}') }; m.receiveShadow = true; scene.add(m)
  }
  const snowMat = std({ color: SNOW, roughness: .88, envMapIntensity: .5 }, { snow: .8, wrap: .35, albedo: 'diffuseColor.rgb*=.86+.2*n3(vWp*2.3);', normal: 'occ=mix(.42,1.,smoothstep(-.7,.45,wn.y));' })

  // ---- Cây thông: ~2500 tán cành (ảnh quét cành linh sam thật) + cụm tuyết đọng có khối
  {
    const plane = (roll, wid) => {
      const g = new THREE.PlaneGeometry(1, 1, 6, 2), p = g.attributes.position
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .5, z = p.getY(i); const y = .24 * x - .5 * x * x + .14 * x ** 4 - abs(z) * .34 * (1 - x * .4); const zz = z * wid; p.setXYZ(i, x, y * cos(roll) - zz * sin(roll), y * sin(roll) + zz * cos(roll)) }
      g.computeVertexNormals(); return g
    }
    const geo = mergeGeometries([plane(.1, 1), plane(-.85, .86), plane(.95, .86)]), ms = [], cols = [], tile = [], pads = []
    const add = (y, r0, len, a, pitch, pad) => {
      const m = new THREE.Matrix4().makeRotationY(-a).multiply(M4(V(r0, y, 0), [rnd(.35, -.35), 0, pitch], V(len, len * .95, len * rnd(1.12, .85)))); ms.push(m); tile.push(floor(R() * 4)); const k = rnd(1.2, .68), w = rnd(.12, -.08); cols.push(new THREE.Color(k * (1 + w), k, k * (1 - w * .8)))
      if (pad && R() < pad) for (let i = 0, n = 1 + (R() < .6) + (R() < .25); i < n; i++) { const x = rnd(.9, .34), s = len * rnd(.2, .095); pads.push(m.clone().multiply(M4(V(x, .24 * x - .5 * x * x + .14 * x ** 4 + .012, rnd(.15, -.15) * (1.1 - x)), [rnd(.2, -.2), rnd(PI), rnd(.2, -.2)], V(s * rnd(1.5, .9) / len, s * rnd(.42, .24) / len, s * rnd(1, .6) / len)))) }
    }
    const D = small ? 1.32 : .98
    for (let y = .7; y < 23.6; y += lerp(.58, .4, y / 24) * (small ? 1.12 : 1)) {
      const Rr = surf(y) * lerp(1.06, .86, (y / 2.1) % 1), n = ceil(Rr * TAU / D) + 3, k = y / 24
      for (let i = 0; i < n; i++) { const len = min(Rr + .25, lerp(3.4, 1.35, k)) * rnd(1.22, .8); add(y + rnd(.24, -.24), Rr - len * .93 + rnd(.2, -.24), len, (i + rnd()) / n * TAU, lerp(-.22, .62, k ** 1.3) + rnd(.18, -.18), .62) }
      if (Rr > 1.4) for (let i = 0; i < n * .75; i++) { const len = min(Rr * .75, 3) * rnd(1.1, .8); add(y + rnd(.28, -.28), Rr * .74 - len * .9, len, rnd(TAU), lerp(.02, .7, k) + rnd(.22, -.22), 0) }
    }
    for (let i = 0; i < 12; i++) add(22.9 + i * .1, 0, 1.05 - i * .02, i * 2.4, 1.02 + rnd(.12), 0)
    const RAD = `length(vWp.xz)/max(.35,mix(${f(TREE.r0)},${f(TREE.r1)},(vWp.y-${f(TREE.y0)})/${f(TREE.y1 - TREE.y0)}))`
    const tm = { map: X.bough, normalMap: X.bough_n, normalScale: new THREE.Vector2(1.1, 1.1), alphaTest: .36, side: 2, roughness: .62, envMapIntensity: .35 }, to = {
      pre: 0, wrap: .45, vdef: 'attribute float aT;', uv: 'vMapUv=(uv*.985+.0075+vec2(mod(aT,2.),floor(aT*.5+.01)))*.5;vNormalMapUv=vMapUv;',
      vert: `{vec3 ip=instanceMatrix[3].xyz;float sw=sin(uTime*1.1+ip.x*1.7+ip.y*2.3)*.016+sin(uTime*2.7+ip.z*3.1)*.006;vec3 wp0=(instanceMatrix*vec4(position,1.)).xyz;transformed.y+=(sw+band(wp0)*.3)*position.x;}`,
      albedo: `{vec2 du=vMapUv*2048.;float lod=max(0.,.5*log2(max(dot(dFdx(du),dFdx(du)),dot(dFdy(du),dFdy(du)))));diffuseColor.a*=1.+lod*.24;diffuseColor.rgb*=vec3(.8,1.12,1.02);occ=mix(.1,1.,smoothstep(.5,1.02,${RAD}));}`,
      normal: `{vec3 out3=normalize(vec3(vWp.x,length(vWp.xz)*.42,vWp.z)+1e-4);wn=normalize(wn+out3*.75);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
        float sn=smoothstep(.5,.78,n3(vWp*2.1)*.5+n3(vWp*9.)*.3+wn.y*.36)*smoothstep(.12,.5,vMapUv.x*2.-floor(vMapUv.x*2.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.93),sn*.82);}`,
    }, mat = lum(new THREE.MeshStandardMaterial(tm), to)
    geo.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(tile), 1)); const tree = inst(geo, mat, ms); cols.forEach((c, i) => tree.setColorAt(i, c)); tree.castShadow = true; tree.receiveShadow = true; scene.add(tree)
    // Ghi độ sâu trước rồi mới tô màu: mỗi điểm ảnh của tán lá chỉ phải tính sáng một lần
    const pre = new THREE.InstancedMesh(geo, lum(new THREE.MeshStandardMaterial({ ...tm, colorWrite: false }), { ...to, pre: 1 }), ms.length); pre.instanceMatrix = tree.instanceMatrix; pre.instanceColor = tree.instanceColor; pre.frustumCulled = false; pre.renderOrder = -2; scene.add(pre)
    tree.customDepthMaterial = new THREE.MeshDepthMaterial({ map: X.bough, alphaTest: .4, side: 2 }); tree.customDepthMaterial.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv+vec2(mod(aT,2.),floor(aT*.5+.01)))*.5;') }
    const pad = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('uv').deleteAttribute('normal'), 1e-3), pp = pad.attributes.position
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), k = .72 + .55 * noise(x * 1.9 + 5, z * 1.9 + y) + .16 * noise(x * 5, z * 5 + 3); pp.setXYZ(i, x * k, (y > 0 ? y : y * .35) * (.7 + .6 * noise(x * 2.7, z * 2.7 + 9)), z * k) } pad.computeVertexNormals()
    const pm = inst(pad, snowMat, pads.filter((_, i) => !small || i % 2)); pm.castShadow = pm.receiveShadow = true; pm.renderOrder = -1; scene.add(pm)
    const core = new THREE.Mesh(new THREE.ConeGeometry(5.2, 20.5, 24), std({ color: '#040a08', roughness: 1, envMapIntensity: 0 })); core.position.y = 11.6; core.castShadow = true
    X.bark.repeat.set(3, 3); const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.62, 1, 4, 18), std({ map: X.bark, roughness: 1 })); trunk.position.y = 1.2; scene.add(core, trunk)
  }

  // ---- Dây điện bọc vải bện đỏ, bóng đèn, quầng sáng
  const wireMat = std({ color: '#b01c19', roughness: .72 }, {
    stage: true, vdef: 'attribute vec2 aS;varying vec2 vS;', vert: 'vS=aS;', fdef: 'varying vec2 vS;uniform float uHeadS;',
    albedo: `{float u=vS.x*210.,v=vS.y*5.,k=smoothstep(1.4,.3,fwidth(u));float b=max(sin(u+v),sin(u-v));diffuseColor.rgb*=mix(1.,.42+.72*smoothstep(-.2,.95,b),k);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.74,.66),k*.5*step(.93,sin(u*.5+v*.5))*step(0.,b));}`,
    normal: `{float u=vS.x*210.,v=vS.y*5.,k=smoothstep(1.4,.3,fwidth(u));normal=normalize(normal+k*.45*vec3(dFdx(sin(u+v)+sin(u-v)),dFdy(sin(u+v)+sin(u-v)),0.));}`,
    add: `{float k=uHeadS-vS.x;float on=step(0.,k)*step(0.,uHeadS);outgoingLight+=on*uHeadI*(vec3(.7,.9,1.)*4.5*exp(-max(k,0.)*1.6)*(.35+.65*abs(dot(wn,normalize(cameraPosition-vWp))))+diffuseColor.rgb*vec3(3.4,2.6,1.6)*exp(-max(k,0.)*.22)*pow(abs(dot(wn,normalize(cameraPosition-vWp))),1.5));}`,
  })
  const first = cord(OUT.clone().addScaledVector(N, SEAT)).getLength(), cut = floor(first / .1), wire = new THREE.Mesh(tube(samples.slice(cut), k => lerp(.02, .034, min(1, k * 12)), i => (i + cut) * .1), wireMat); wire.castShadow = true; scene.add(wire)
  const flex = new THREE.Mesh(new THREE.BufferGeometry(), wireMat); flex.frustumCulled = false; scene.add(flex)
  W.setCord = (pos, lag) => { const p = cord(pos, lag).getPoints(56); flex.geometry.dispose(); flex.geometry = tube(p, () => .02, i => i / 56 * first, 16) }

  const bulbs = []
  {
    const a = TREE.r0, b = (TREE.r0 - TREE.r1) / 2, K = TAU * TREE.turns / TREE.gap, tot = K * (a - b)
    for (let i = 0; i + .5 < tot; i++) { const v = (a - Math.sqrt(a * a - 4 * b * (i + .5) / K)) / (2 * b); bulbs.push({ i, v, p: drape(v, spiral(v)) }) }
    const g = new THREE.LatheGeometry([[0, -.24], [.03, -.225], [.062, -.19], [.092, -.13], [.104, -.06], [.1, 0], [.082, .055], [.058, .09], [.062, .095], [.062, .12], [.056, .125], [.06, .14], [.056, .17], [.03, .185], [0, .185]].map(p => new THREE.Vector2(...p)), 14)
    const ms = bulbs.map(({ p, i }) => M4(p.clone().add(V(0, -.13, 0)), [sin(i * 3) * .5, 0, cos(i * 5) * .5], .92))
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flatMap(b => [b.v, b.i])), 2))
    scene.add(inst(g, new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `${LUM} attribute vec2 aB;varying vec3 vN,vE;varying float vY,vOn,vI;void main(){vY=position.y;vI=aB.y;float x=uHead-aB.x;vOn=step(0.,x)*(1.+3.*exp(-max(x,0.)*130.));vec4 w=instanceMatrix*vec4(position,1.);vWp=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vE=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `${LUM} varying vec3 vN,vE;varying float vY,vOn,vI;void main(){vec3 n=normalize(vN),e=normalize(vE);float f=max(0.,dot(n,e)),tw=.86+.14*sin(uTime*1.7+vI*2.1),sp=pow(max(0.,dot(reflect(-e,n),normalize(vec3(-.5,.7,.5)))),60.);vec3 c=bulbCol(vI);
        if(vY>.085){gl_FragColor=vec4(vec3(.022,.05,.036)*(.4+.6*f)*(reveal(vWp)+vOn*1.4*uLights)+sp*.05,1.);return;}
        float fil=pow(f,3.)*smoothstep(-.2,-.05,vY)*smoothstep(.09,0.,vY);gl_FragColor=vec4(c*vOn*uLights*tw*(.5+1.5*f)+mix(c,vec3(1.,.86,.62),.7)*fil*vOn*uLights*3.2+(c*.1+pow(1.-f,3.)*.1+sp*.5)*reveal(vWp),1.);}`,
    }), ms))
    scene.add(pts({ position: A(bulbs.flatMap(b => [b.p.x, b.p.y - .2, b.p.z]), 3), aB: A(bulbs.flatMap(b => [b.v, b.i]), 2) }, 'float x=uHead-aB.x;float on=step(0.,x)*(1.+5.*exp(-max(x,0.)*110.));sz=1.25;vC=vec4(bulbCol(aB.y),on*uLights*.2*(.88+.12*sin(uTime*1.7+aB.y*2.1)));', 'float k=1.-sqrt(d);gl_FragColor=vec4(vC.rgb*vC.a*(k*k*k+.4*k*k*k*k*k*k),1.);'))
    // Đèn đom đóm rải trong tán lá, bật theo độ cao dòng điện
    const n = small ? 520 : 950, p = [], q = []
    for (let i = 0; i < n; i++) { const y = lerp(1.2, 23, 1 - Math.sqrt(1 - R() * .985)), a = rnd(TAU), r = surf(y) * rnd(1.03, .88); p.push(cos(a) * r, y, sin(a) * r); q.push(vOf(y), rnd(100)) }
    scene.add(pts({ position: A(p, 3), aB: A(q, 2) }, 'float on=smoothstep(0.,.02,uHead-aB.x);sz=.17;float tw=pow(.5+.5*sin(uTime*(.7+fract(aB.y)*1.4)+aB.y*7.),2.);vC=vec4(mix(vec3(1.,.6,.25),vec3(1.,.8,.55),fract(aB.y*3.)),on*uLights*(.35+.9*tw));', 'float k=1.-sqrt(d);gl_FragColor=vec4(vC.rgb*vC.a*(k*k*.7+pow(k,6.)*8.),1.);'))
  }
  W.bulbs = bulbs

  // ---- Quả châu tráng gương / mờ / kim tuyến, đèn ông sao nhỏ
  const starGeo = (R1 = 1, R2 = .42, d = .3) => {
    const p = [], c = [], rim = i => { const a = PI / 2 + i * PI / 5, r = i % 2 ? R2 : R1; return [cos(a) * r, sin(a) * r, 0] }
    for (let i = 0; i < 10; i++) for (const s of [1, -1]) { const a = rim(i), b = rim((i + 1) % 10), z = [0, 0, d * s], ea = i % 2 ? .45 : 1, eb = i % 2 ? 1 : .45; p.push(...z, ...(s > 0 ? a : b), ...(s > 0 ? b : a)); c.push(0, 0, s > 0 ? ea : eb, 0, s > 0 ? eb : ea, 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', A(p, 3)); g.setAttribute('aE', A(c, 2)); g.computeVertexNormals(); return g
  }
  const starMat = k => new THREE.ShaderMaterial({
    uniforms: U, side: 2,
    vertexShader: `${LUM} attribute vec2 aE;varying vec2 vE;varying vec3 vL,vN;varying float vOn;void main(){vE=aE;vL=position;vN=normal;vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nw=modelMatrix*w;vWp=w.xyz;vOn=${k ? 'uStar' : `step((w.y-${f(TREE.y0)})/${f(TREE.y1 - TREE.y0)},uHead)*uLights`};gl_Position=projectionMatrix*viewMatrix*w;}`,
    // giấy bóng kính đỏ căng trên nan tre: sáng ở lòng, có thớ giấy, nếp và bóng nan ở mép
    fragmentShader: `${LUM} varying vec2 vE;varying vec3 vL,vN;varying float vOn;void main(){float r=length(vL.xy)/${k ? '1.75' : '1.'},a=atan(vL.y,vL.x);float lamp=1./(1.+9.*r*r),fib=.8+.4*n3(vec3(a*26.,r*3.,1.))*n3(vL*31.),fold=.82+.18*sin(r*46.+n3(vL*6.)*5.);
      float face=.62+.38*clamp(dot(normalize(vN),normalize(vec3(-.45,.6,.65))),0.,1.);vec3 c=mix(vec3(1.,.035,.02),vec3(1.,.42,.08),smoothstep(.1,.6,lamp))*(.25+2.1*lamp)*fib*fold*face;c+=vec3(1.,.72,.36)*pow(lamp,5.)*2.2;
      float nan1=min(min(vE.y,1.-vE.y),1.);float w=fwidth(vE.y)*1.2+.035*(1.2-r);c*=mix(.22,1.,smoothstep(0.,w,nan1));gl_FragColor=vec4(c*vOn*${k ? '1.' : '1.1'}+vec3(.12,.012,.01)*face*reveal(vWp),1.);}`,
  })
  {
    const B = [[], [], []], bc = [[], [], []], caps = [], stars = []
    for (let i = 0; i < 165; i++) {
      const y = lerp(1.6, 21.4, 1 - Math.sqrt(1 - (i + .5) / 165)), a = i * 2.39996 + rnd(.4), fr = ((vOf(y) * TREE.turns - (a / TAU - TREE.th0 / TAU)) % 1 + 1) % 1
      if (fr < .14 || fr > .9) continue // tránh đè lên dây đèn
      const r = surf(y) + rnd(.16, -.1), s = rnd(.4, .19), p = V(cos(a) * r, y - s, sin(a) * r)
      if (i % 10 === 4 && y < 18) { stars.push(M4(p, [rnd(.2, -.2), PI / 2 - a, rnd(.25, -.25)], .56)); continue }
      const k = [0, 1, 0, 2, 0, 1][i % 6]; B[k].push(M4(p, [rnd(.3, -.3), rnd(6), rnd(.3, -.3)], s)); bc[k].push(k === 2 ? ['#d8a24a', '#a51815'][i % 2] : ['#a30d0b', '#c98a35', '#c9d3d8', '#8f0f0d', '#0f4b43', '#b5573f'][(i * 7 + (i >> 2)) % 6]); caps.push(M4(p.clone().add(V(0, s * 1.04, 0)), [0, 0, 0], s))
    }
    const ball = new THREE.SphereGeometry(1, 40, 28), frost = 'float sn=smoothstep(.62,.95,wn.y+.35*n3(vWp*6.)-.12);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.94),sn*.8);roughnessFactor=mix(roughnessFactor,.85,sn);metalnessFactor*=1.-sn;'
    const P = [{ roughness: .055, metalness: 1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.25 }, { roughness: .4, metalness: .85, clearcoat: 0, envMapIntensity: 1.1 }, { roughness: .5, metalness: .7, envMapIntensity: 1 }]
    P.forEach((p, k) => { const m = inst(ball, lum(new THREE.MeshPhysicalMaterial(p), { wrap: .15, gloss: [420, 26, 40][k], spec: [1.5, .16, .12][k], normal: frost + (k === 2 ? 'vec3 gq=floor(vWp*118.);vec3 gj=vec3(h3(gq),h3(gq+7.),h3(gq+13.))-.5;wn=normalize(wn+gj*1.3);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);' : ''), add: k ? '' : 'outgoingLight+=glow*pow(1.-abs(dot(wn,normalize(cameraPosition-vWp))),3.)*.8;' }), B[k], bc[k]); m.castShadow = true; scene.add(m) })
    const capG = mergeGeometries([new THREE.CylinderGeometry(.17, .21, .2, 18), new THREE.TorusGeometry(.09, .02, 6, 16).translate(0, .17, 0)])
    scene.add(inst(capG, std({ color: '#c79a52', metalness: 1, roughness: .32 }, { gloss: 60, spec: .3 }), caps), inst(starGeo(), starMat(0), stars))
  }
  // Đèn ông sao trên đỉnh: giấy bóng kính đỏ, nan tre, vòng tre, tua
  {
    const g = W.star = new THREE.Group(); g.position.set(0, TREE.H + 1.2, 0); g.add(new THREE.Mesh(starGeo(1.75, .72, .5), starMat(1)))
    const bamboo = std({ color: '#a8793f', roughness: .6 }, { wrap: .6 }), rod = (a, b, r = .028) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 7), bamboo); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m) }
    const rim = i => { const a = PI / 2 + i * PI / 5, r = i % 2 ? .72 : 1.75; return V(cos(a) * r, sin(a) * r, 0) }; for (let i = 0; i < 10; i++) rod(rim(i), rim((i + 1) % 10))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.84, .042, 8, 72), bamboo); g.add(ring)
    const halo = pts({ position: A([0, 0, 0], 3) }, 'sz=22.;vC=vec4(1.,.52,.22,uStar);', 'float r=sqrt(d),a=atan(u.y,u.x);float ray=pow(abs(cos(a*2.)),90.)*.3+pow(abs(cos(a*2.+.785)),140.)*.1;float k=.006/(r*r+.012)*.22+ray*pow(1.-r,4.)*.4+pow(1.-r,5.)*.07;gl_FragColor=vec4(vC.rgb*vC.a*k*(1.-d),1.);', { max: 1400 }); g.add(halo); scene.add(g)
  }

  // ---- Hộp quà: gấm đỏ, vải ca-rô, giấy kraft, giấy in; nơ ruy băng; tuyết phủ
  {
    const print = (bg, d) => canvasTex(512, 512, (c, w) => { c.fillStyle = bg; c.fillRect(0, 0, w, w); for (let i = 0; i < 5200; i++) { c.fillStyle = i % 2 ? '#ffffff12' : '#00000014'; c.save(); c.translate((i * 197.3) % w, (i * 89.7) % w); c.rotate(i); c.fillRect(0, 0, 9, .9); c.restore() } d(c, w) })
    const kraft = print('#8a6238', () => { }), green = print('#0c342d', (c, w) => { c.strokeStyle = c.fillStyle = '#c79a4e'; c.lineWidth = 2; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { c.save(); c.translate((i + (j % 2) * .5 + .25) * w / 6, (j + .5) * w / 6); c.rotate(((i * 7 + j * 3) % 5 - 2) * .1); for (let k = 0; k < 8; k++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(0, 5); c.lineTo(0, 22); c.moveTo(-5, 18); c.lineTo(0, 12); c.lineTo(5, 18); c.stroke() } c.restore() } })
    const cream = print('#cfc4b0', (c, w) => { c.strokeStyle = '#8f1916'; c.lineCap = 'round'; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { c.save(); c.translate((i + (j % 2) * .5 + .3) * w / 5, (j + .5) * w / 5); c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -28); c.lineTo(0, 28); for (let k = 0; k < 5; k++) for (const o of [-1, 1]) { c.moveTo(0, -20 + k * 9); c.lineTo(o * (4 + k * 3.2), -13 + k * 9) } c.stroke(); c.restore() } })
    const nn = k => new THREE.Vector2(k, k), mats = [{ map: X.jac, color: '#8c1013', normalMap: X.jac_n, normalScale: nn(1.5), roughness: .5, metalness: .12 }, { map: X.ging, normalMap: X.ging_n, normalScale: nn(1), roughness: .92 }, { map: kraft, normalMap: X.paper_n, normalScale: nn(.2), roughness: .82 }, { map: green, normalMap: X.paper_n, normalScale: nn(.2), roughness: .46 }, { map: cream, normalMap: X.paper_n, normalScale: nn(.2), roughness: .62 }]
    const boxes = mats.map(() => []), rib = [], caps = [], RC = ['#c9b083', '#8f1012', '#8f1012', '#a81d1a', '#0d3a33']
    gifts.forEach(([x, z, w, h, r], i) => {
      const y = ground(x, z) - h * .13 + h / 2, d = w * rnd(1.05, .8), k = [3, 0, 2, 1, 4, 0, 2, 3, 2, 1, 0, 3, 4, 1, 4][i], m = M4(V(x, y, z), [rnd(.08, -.08), r, rnd(.08, -.08)]), L = (g, p, s = 1, ee = [0, 0, 0]) => bake(g, m.clone().multiply(M4(p, ee, s)), RC[k])
      const bg = new RoundedBoxGeometry(w, h, d, 3, .035), q = bg.attributes.position; for (let j = 0; j < q.count; j++) { const a = q.getX(j), b = q.getY(j), c = q.getZ(j), bulge = .016 * sin(a * 5 + i) * sin(b * 4 + i * 2); q.setXYZ(j, a + sign(a) * bulge, b, c + sign(c) * bulge) } boxes[k].push(bake(boxUv(bg, [1.1, .9, .7, .62, .62][k]), m))
      const rw = w * .058; for (const [sx, sz] of [[rw * 2, d * 1.012], [w * 1.012, rw * 2]]) rib.push(L(boxUv(new THREE.BoxGeometry(sx, h * 1.008, sz), 2.2), V()))
      const th = [.2, .1, .26, .13, .3][i % 5]; caps.push(bake(cap(w * 1.02, d * 1.02, th, i * 3.7), m.clone().multiply(M4(V(0, h / 2 + .01, 0))))); rib.push(L(bow(rnd), V(0, h / 2 + th * .62, 0), w * .52, [0, rnd(3), 0]))
    })
    boxes.forEach((l, i) => l.length && scene.add(merged(l, std(mats[i], { wrap: .2, pool: 1.7, normal: 'occ=mix(.34,1.,smoothstep(-.5,1.1,vWp.y-.1));{float sn=smoothstep(.55,.95,n3(vWp*3.1)*.6+n3(vWp*13.)*.3+wn.y*.4-smoothstep(.3,1.4,vWp.y)*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.92),sn*.75);}' }))))
    scene.add(merged(rib, lum(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .1, side: 2, sheen: 1, sheenRoughness: .35, sheenColor: C('#ffb8a0'), envMapIntensity: 1.2 }), { wrap: .25, pool: 1.7, gloss: 14, spec: .06, fdef: '', normal: '{float w=sin(vUvR.x*190.);normal=normalize(normal+vec3(0.,.05*w,0.));}', uv: 'vUvR=uv;', vdef: 'varying vec2 vUvR;' })), merged(caps, snowMat))
    const rm = scene.children.at(-2).material, o2 = rm.onBeforeCompile; rm.onBeforeCompile = s => { o2(s); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvR=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvR;') }
  }

  // ---- Cọc gỗ cũ, ổ sứ, phích cao su
  {
    const rot = Math.atan2(-N.z, N.x), g = new THREE.Group(); g.position.copy(OUT); g.rotation.y = rot // trục x cục bộ = N
    const post = new THREE.Mesh(boxUv(new RoundedBoxGeometry(.42, 2.5, .6, 3, .03), 1.15), std({ map: X.plank, normalMap: X.plank_n, normalScale: new THREE.Vector2(1.6, 1.6), color: '#b7a493', roughness: .95 }, { normal: 'occ=mix(.3,1.,smoothstep(-.4,.9,vWp.y));' })); post.position.set(-.28, -.72, 0); post.castShadow = true
    const hat = new THREE.Mesh(cap(.58, .74, .24, 4.4, 24), snowMat); hat.position.set(-.28, .54, 0); hat.castShadow = true
    const grime = { stage: true, gloss: 60, spec: .05, albedo: 'diffuseColor.rgb*=.8+.24*n3(vWp*19.)+.06*n3(vWp*90.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.25,.17),smoothstep(.62,.95,n3(vWp*7.+3.))*.22);' }
    const cream = lum(new THREE.MeshPhysicalMaterial({ color: '#d9cdb9', roughness: .3, clearcoat: .6, clearcoatRoughness: .25 }), grime), dark = std({ color: '#050403', roughness: .7 }, { stage: true })
    const hole = (r, y) => { const s = new THREE.Path(); s.absarc(0, y, r, 0, TAU, true); return s }
    const sh = new THREE.Shape(), w = .21, c = .05; sh.moveTo(-w + c, -w); sh.lineTo(w - c, -w); sh.quadraticCurveTo(w, -w, w, -w + c); sh.lineTo(w, w - c); sh.quadraticCurveTo(w, w, w - c, w); sh.lineTo(-w + c, w); sh.quadraticCurveTo(-w, w, -w, w - c); sh.lineTo(-w, -w + c); sh.quadraticCurveTo(-w, -w, -w + c, -w); sh.holes.push(hole(.125, 0))
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .022, bevelSize: .012, bevelThickness: .012, bevelSegments: 5, curveSegments: 48 }), cream); plate.rotation.y = PI / 2; plate.position.x = -.03
    const ringG = new THREE.Mesh(new THREE.TorusGeometry(.131, .007, 10, 60), cream); ringG.rotation.y = PI / 2; ringG.position.x = .006
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.126, .122, .05, 60, 1, true), std({ color: '#b5a892', roughness: .45, side: 2 }, { stage: true })); cup.rotation.z = PI / 2; cup.position.x = -.03
    const base = new THREE.Mesh(new THREE.CircleGeometry(.126, 48), cream); base.rotation.y = PI / 2; base.position.x = -.05; g.add(post, hat, plate, ringG, cup, base)
    const metal = std({ color: '#c9a468', metalness: 1, roughness: .32, envMapIntensity: 1.5 }, { stage: true, gloss: 90, spec: .3 })
    for (const z of [-.045, .045]) { const h = new THREE.Mesh(new THREE.CircleGeometry(.02, 24), dark), e = new THREE.Mesh(new THREE.TorusGeometry(.021, .0028, 8, 28), metal); h.rotation.y = e.rotation.y = PI / 2; h.position.set(-.0485, 0, z); e.position.set(-.048, 0, z); g.add(h, e) }
    for (const y of [-.082, .082]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, .006, 18), metal); s.rotation.z = PI / 2; s.position.set(-.047, y, 0); g.add(s) } scene.add(g)
    const plug = W.plug = new THREE.Group(); plug.rotation.y = rot
    const rubber = std({ color: '#a81613', roughness: .56 }, { stage: true, gloss: 18, spec: .05, albedo: 'diffuseColor.rgb*=.78+.3*n3(vWp*34.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.2,.17),smoothstep(.7,.95,n3(vWp*52.)*.6+n3(vWp*11.)*.45)*.4);', normal: '{vec3 q=vWp*420.;normal=normalize(normal+(vec3(n3(q),n3(q+9.),n3(q+17.))-.5)*.2);}' })
    const pr = [[0, 0], [.09, 0], [.1, .004], [.106, .012], [.107, .04], [.103, .044], [.103, .05], [.107, .054], [.107, .078], [.102, .088], [.092, .1], [.078, .135], [.064, .185], [.056, .2], [.05, .206]]; for (let i = 0; i < 5; i++) { const x = .21 + i * .02, r = .046 - i * .0035; pr.push([r, x], [r + .001, x + .009], [r - .009, x + .011], [r - .009, x + .018]) } pr.push([.026, .312], [.022, .32], [0, .32])
    const body = new THREE.Mesh(new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), 56), rubber); body.rotation.z = -PI / 2; plug.add(body)
    for (const z of [-.045, .045]) { const p = new THREE.Mesh(new THREE.CapsuleGeometry(.0145, .1, 6, 18), metal), s = new THREE.Mesh(new THREE.CylinderGeometry(.0165, .0165, .034, 18), dark); p.rotation.z = s.rotation.z = PI / 2; p.position.set(-.055, 0, z); s.position.set(-.014, 0, z); plug.add(p, s) }
    scene.add(plug)
  }

  // ---- Rừng linh sam xa (ảnh chụp từ mô hình quét) và ngôi làng sẽ lên đèn khi sóng quét qua
  {
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); const ms = [], cols = [], ty = [], n = small ? 420 : 760
    const put = (x, z, h) => { ms.push(M4(V(x, ground(x, z) - h * .03, z), [0, Math.atan2(-x, -z) + rnd(.3, -.3), 0], V(h * .52 * (R() < .5 ? -1 : 1), h, 1))); ty.push(floor(R() * 3)); const k = rnd(1.1, .6); cols.push(new THREE.Color(k, k, k)) }
    for (const [x, z, h] of [[-31, -9, 17], [-37, -20, 21], [-42, -8, 19], [36, -14, 19], [43, -24, 22], [31, -33, 15], [-24, -36, 14], [47, -8, 20], [-48, -28, 22], [22, -42, 13]]) put(x, z, h)
    for (let i = 0; i < n; i++) { const a = rnd(TAU), r = lerp(54, 150, R() ** .85), x = cos(a) * r, z = sin(a) * r; if (z < -50 && z > -96 && abs(x) < 52 && R() < .88) continue; put(x, z, rnd(19, 8)) }
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(ty), 1))
    const t = inst(g, lum(new THREE.MeshStandardMaterial({ map: X.far, normalMap: X.far_n, alphaTest: .34, side: 2, roughness: .9, envMapIntensity: .3 }), { pool: 0, vdef: 'attribute float aT;', uv: 'vMapUv=vec2((uv.x*.98+.01+aT)/3.,uv.y);vNormalMapUv=vMapUv;', albedo: '{vec2 du=vMapUv*vec2(1536.,1024.);diffuseColor.a*=1.+max(0.,.5*log2(max(dot(dFdx(du),dFdx(du)),dot(dFdy(du),dFdy(du)))))*.35;diffuseColor.rgb*=vec3(1.3,1.75,1.75);}', normal: 'float sn=smoothstep(.12,.42,wn.y*.7+n3(vWp*.9)*.3+n3(vWp*3.3)*.3-.06);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.15,1.27,1.4),sn*.92);wn=normalize(wn*vec3(.7,1.,.7)+normalize(vec3(-vWp.x,0.,-vWp.z))*.5+vec3(0.,.7,0.));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);' }), ms); cols.forEach((c, i) => t.setColorAt(i, c)); scene.add(t)
    const winTex = canvasTex(128, 160, (c, w, h) => { const q = c.createRadialGradient(w * .5, h * .42, 6, w * .5, h * .5, h * .72); q.addColorStop(0, '#fff0c4'); q.addColorStop(.45, '#ffb552'); q.addColorStop(1, '#b8561b'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#7a3a1c88'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * .34, h * .4, 0, h * .8); c.fill(); c.beginPath(); c.moveTo(w, 0); c.quadraticCurveTo(w * .66, h * .4, w, h * .8); c.fill(); c.fillStyle = '#2a1a10'; c.fillRect(w * .47, 0, w * .06, h); c.fillRect(0, h * .4, w, h * .045); c.strokeStyle = '#2a1a10'; c.lineWidth = 13; c.strokeRect(0, 0, w, h) })
    const wall = [], roof = [], win = [], smoke = [], tri = (w, h, d) => new THREE.ExtrudeGeometry(new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, h]].map(p => new THREE.Vector2(...p))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)
    const house = (x, z, w, h, d, ry, col, ch = 1) => {
      const m = M4(V(x, ground(x, z) - .4, z), [0, ry, 0]), P = (l, geo, p, e = [0, 0, 0], s = 1, c = '#fff') => l.push(bake(geo, m.clone().multiply(M4(p, e, s)), c)), rh = w * .66
      P(wall, boxUv(new THREE.BoxGeometry(w, h, d), .3), V(0, h / 2, 0), undefined, 1, col); P(wall, boxUv(tri(w, rh, d), .3), V(0, h, 0), undefined, 1, col)
      const sl = hypot(w / 2, rh) * 1.2; for (const o of [-1, 1]) P(roof, cap(sl, d * 1.16, .5, x + o * 7, 16), V(o * w * .275, h + rh * .47, 0), [0, 0, -o * Math.atan2(rh, w / 2)])
      P(roof, cap(w * 1.5, d * 1.3, .5, x * 2, 14), V(0, .3, 0)) // tuyết dồn quanh chân nhà
      if (ch) { P(wall, new THREE.BoxGeometry(.8, 2.2, .8), V(w * .26, h + rh * .86, -d * .2), undefined, 1, '#6b4a3e'); P(roof, cap(1, 1, .3, x, 8), V(w * .26, h + rh * .86 + 1.1, -d * .2)); const q = V(w * .26, h + rh * .86 + 1.5, -d * .2).applyMatrix4(m); for (let i = 0; i < 9; i++) smoke.push(q.x, q.y, q.z, i / 9 + rnd(.05)) }
      for (const i of [-1, 1]) { P(win, new THREE.PlaneGeometry(1.05, 1.35), V(i * w * .25, h * .52, d / 2 + .03)); for (const o of [-1, 1]) P(win, new THREE.PlaneGeometry(1.05, 1.35), V(o * (w / 2 + .03), h * .52, i * d * .25), [0, o * PI / 2, 0]) }
      P(win, new THREE.PlaneGeometry(.75, .9), V(0, h + rh * .3, d / 2 + .03))
    }
    const c2 = ['#a9744f', '#8e7f6e', '#75878a', '#b0815e', '#87513f']
    ;[[-38, -66, .5], [-31, -74, .3], [-22, -58, .35], [-13, -80, .1], [5, -72, -.1], [13, -60, -.15], [20, -76, -.3], [24, -60, -.3], [46, -70, -.55], [-46, -76, .6], [44, -84, -.5], [-4, -92, 0]].forEach(([x, z, r], i) => house(x, z, rnd(6.6, 4.8), rnd(4.2, 3), rnd(8.4, 6), r, c2[i % 5]))
    { // nhà thờ
      const x = 35, z = -62, m = M4(V(x, ground(x, z) - .4, z), [0, -.42, 0]), P = (l, geo, p, e = [0, 0, 0], s = 1, c = '#fff') => l.push(bake(geo, m.clone().multiply(M4(p, e, s)), c)); house(x + 2, z - 4.6, 8, 6.4, 13, -.42, '#cbbfae', 0)
      P(wall, boxUv(new THREE.BoxGeometry(4.2, 13, 4.2), .3), V(0, 6.5, 3), undefined, 1, '#d5c8b8'); P(wall, new THREE.BoxGeometry(4.7, .4, 4.7), V(0, 13, 3), undefined, 1, '#8c7f70'); P(roof, new THREE.ConeGeometry(3.3, 8.5, 4, 5), V(0, 17.4, 3), [0, PI / 4, 0]); P(wall, new THREE.BoxGeometry(.18, 2.2, .18), V(0, 22.5, 3), undefined, 1, '#e9c27c'); P(wall, new THREE.BoxGeometry(1.2, .18, .18), V(0, 22.8, 3), undefined, 1, '#e9c27c')
      P(win, new THREE.CircleGeometry(.95, 28), V(0, 10.4, 5.15)); P(win, new THREE.PlaneGeometry(1.5, 3.2), V(0, 2.2, 5.15)); P(win, new THREE.PlaneGeometry(.8, 2), V(0, 6.6, 5.15))
    }
    scene.add(merged(wall, std({ vertexColors: true, map: X.plank, normalMap: X.plank_n, roughness: .95, color: new THREE.Color(5, 7, 9.5) }, { pool: 0, normal: 'occ=.55+.45*smoothstep(0.,1.,n3(vWp*.5)+wn.y);' }), false), merged(roof, snowMat, false), merged(win, lum(new THREE.MeshBasicMaterial({ vertexColors: true, map: winTex }), { flat: 1, pool: 0, fog: .5, add: 'outgoingLight*=1.7;' }), false))
    scene.add(pts({ aK: A(smoke, 4) }, 'float k=fract(aK.w+uTime*.045);p=aK.xyz+vec3(k*k*7.+sin(k*9.+aK.x)*.5,k*9.,k*2.);sz=1.2+k*5.;vC=vec4(vec3(.16,.2,.235),reveal(p)*.16*smoothstep(0.,.12,k)*(1.-k));', '', { normal: 1, max: 160 }))
  }

  // ---- Hạt: tuyết rơi, tia lửa theo đầu dòng điện, bụi tuyết bị sóng hất lên
  const four = (n, fn) => A(Float32Array.from({ length: n * 4 }, fn || (() => R())), 4)
  scene.add(pts({ aR: four(small ? 2600 : 5200) }, `p=vec3((aR.x-.5)*96.,mod(aR.y*46.-uTime*(1.1+aR.w*1.7),46.)-1.5,(aR.z-.5)*96.);p.xz+=vec2(sin(uTime*.45+aR.w*40.),cos(uTime*.38+aR.x*40.))*(.5+aR.w*1.1);sz=.055+.15*aR.w*aR.w;float rv=reveal(p);vec3 g=strings(p,vec3(0.),1.)+headGlow(p,vec3(0.))*2.+vec3(1.,.6,.3)*uTree*.12/(1.+.004*dot(p.xz,p.xz));vC=vec4(vec3(.72,.84,.95)*rv+g*.8,max(rv,min(1.,dot(g,vec3(1.1))))*(.5+.45*aR.w)*smoothstep(48.,36.,length(p.xz)));float px=sz*uPx/max(.05,distance(p,cameraPosition))/uDpr;vC.a*=min(1.,3.2/px)*smoothstep(1.,3.,distance(p,cameraPosition));`, 'float k=smoothstep(1.,.0,d);gl_FragColor=vec4(vC.rgb,vC.a*k);', { normal: 1, max: 26 }))
  {
    const n = small ? 1500 : 3000, o = [], v = [], b = []
    for (let i = 0; i < n; i++) { const t0 = i < 240 ? rnd(.16) : .2 + (T.top - .2) * i / n, p = i < 240 ? OUT.clone().addScaledVector(N, .02) : at(headS(t0)), k = i < 240 ? 3.2 : 2.4; o.push(p.x, p.y, p.z); const d = V(rnd(1, -1), rnd(1.3, -.4), rnd(1, -1)).normalize().multiplyScalar(rnd(k, .4)); if (i < 240) d.addScaledVector(N, rnd(2.4)); v.push(d.x, d.y, d.z); b.push(t0, rnd(1.1, .3)) }
    scene.add(pts({ aO: A(o, 3), aV: A(v, 3), aB: A(b, 2) }, 'float t=uFilm-aB.x;p=aO+aV*t-vec3(0.,3.4,0.)*t*t;float k=t/aB.y;sz=.075*(1.-k*.6);vC=t<0.||k>1.?vec4(0.):vec4(mix(vec3(.8,.95,1.),vec3(1.,.5,.15),smoothstep(.05,.5,k))*3.,1.-k);', 'float k=1.-d;gl_FragColor=vec4(vC.rgb*vC.a*k*k,1.);', { max: 26 }))
    const m = small ? 1500 : 3200, o2 = [], v2 = [], b2 = []
    for (let i = 0; i < m; i++) { const a = rnd(TAU), r = 2 + 62 * R() ** .8, x = cos(a) * r, z = sin(a) * r, k = rnd(9, 2); o2.push(x, ground(x, z) + .1, z); v2.push(cos(a) * k * 1.5, rnd(7, 1.5), sin(a) * k * 1.5); b2.push(waveT(r), rnd(2.8, 1.2)) }
    scene.add(pts({ aO: A(o2, 3), aV: A(v2, 3), aB: A(b2, 2) }, 'float t=uFilm-aB.x;float dr=(1.-exp(-t*2.2))/2.2;p=aO+aV*dr-vec3(0.,.9,0.)*t*t;float k=t/aB.y;sz=.35+k*1.7;vC=t<0.||k>1.?vec4(0.):vec4(mix(vec3(.95,.9,.8),vec3(.6,.74,.86),smoothstep(0.,.3,k)),(1.-k)*(1.-k)*.2);', '', { normal: 1, max: 90 }))
    scene.add(pts({ position: A([0, 0, 0], 3) }, 'p=uHeadPos;sz=1.9;vC=vec4(.6,.85,1.,uHeadI*smoothstep(.2,3.5,distance(p,cameraPosition)));', 'float r=sqrt(d);gl_FragColor=vec4(vC.rgb*vC.a*(.018/(r*r+.012)+pow(1.-r,4.)*.35)*(1.-d),1.);', { max: 500 }))
  }

  // ---- Vòm năng lượng
  const dome = W.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 36, 0, TAU, 0, PI * .56), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending,
    vertexShader: `${LUM} varying vec3 vN;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vWp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${LUM} varying vec3 vN;void main(){vec3 e=normalize(cameraPosition-vWp);float fr=pow(1.-abs(dot(vN,e)),2.6);float n=n3(vN*7.+vec3(0.,-uTime*2.2,0.)),m=n3(vN*19.+n*3.-uTime),l=pow(1.-abs(n*2.-1.),14.)+.6*pow(1.-abs(m*2.-1.),16.);
      float base=exp(-max(0.,vWp.y)*.5);vec3 c=mix(vec3(1.,.74,.42),vec3(.42,.86,1.),smoothstep(.0,.5,vWp.y/(uWave+1.)+fr*.4));float a=fr*1.05+l*(.16+fr*.9)*exp(-uWave*.02)+base*.3+.01;gl_FragColor=vec4(c*a*uWaveI*1.25*exp(-uWave*.017),1.);}`,
  })); dome.position.y = .3; dome.frustumCulled = false; dome.visible = false; scene.add(dome)
  // Cột sáng giật từ ngôi sao xuống gốc ngay trước khi nổ
  const beam = W.beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.6, TREE.H + 1, 24, 1, true).translate(0, TREE.H / 2, 0), new THREE.ShaderMaterial({ uniforms: { uB: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN,vE;varying float vY;void main(){vY=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float uB;varying vec3 vN,vE;varying float vY;void main(){float f=pow(abs(dot(vN,vE)),3.);gl_FragColor=vec4(vec3(1.,.8,.5)*f*uB*2.2,1.);}' })); beam.visible = false; scene.add(beam)

  // ---- Tia sét nhỏ bật ra quanh đầu dòng điện
  {
    const NB = 9, NS = 9, g = new THREE.BufferGeometry(), pos = new Float32Array(NB * NS * 18); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: C('#bfe6ff').multiplyScalar(5), side: 2, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.frustumCulled = false; scene.add(m)
    const a = V(), b = V(), d = V(), s = V(), e = V(), end = V()
    W.bolts = (t, head, hs, cam, power) => {
      m.visible = power > .02; if (!m.visible) return; const r = rng(floor(t * 26) * 7919 + 3); let o = 0
      for (let i = 0; i < NB; i++) {
        const along = i < 4; along ? at(hs - 1.5 - r() * 3, end) : end.set(r() - .5, r() - .35, r() - .5).normalize().multiplyScalar((.4 + r() * 1.7) * power).add(head)
        a.copy(head); for (let k = 1; k <= NS; k++) {
          const q = k / NS, j = sin(q * PI) * (along ? .3 : .24) * power; b.copy(head).lerp(end, q).add(d.set(r() - .5, r() - .5, r() - .5).multiplyScalar(j * 1.6))
          d.subVectors(b, a); e.subVectors(cam, a); s.crossVectors(d, e).normalize().multiplyScalar(.011 * (1.2 - q) * (e.length() * .22 + .45))
          for (const [p, w] of [[a, 1], [a, -1], [b, 1], [b, 1], [a, -1], [b, -1]]) { pos[o++] = p.x + s.x * w; pos[o++] = p.y + s.y * w; pos[o++] = p.z + s.z * w }
          a.copy(b)
        }
      }
      g.attributes.position.needsUpdate = true
    }
  }
  return W
}
