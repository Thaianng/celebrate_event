import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { N, OUT, SEAT, T, at, clamp, cylMix, film, filmPose, ground, homePose, lerp, smooth, stagePose, surf } from './film.js'
import { U, buildWorld, fairy, lum } from './world.js'
import { CH, CW, INKS, MAX_CARDS, MAX_INK, MAX_TEXT, STOCKS, art, caret, decode, drawCard, encode, hexId, inkCount, layout, loadArt, merge, newCard, newTree, simplify } from './card.js'
import { makeSound } from './sound.js'
const { sin, cos, PI, min, max, exp, abs, hypot, tan } = Math
const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0)
const mark = import.meta.env.DEV ? k => (window.marks ??= []).push([k, Math.round(performance.now())]) : () => { }
const dry = import.meta.env.DEV && /dry/.test(location.search) // kiểm thử logic, không vẽ
let hide = dry
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, small = !(import.meta.env.DEV && /big/.test(location.search)) && (min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches)
const mem = {}, store = { get: k => { try { return localStorage.getItem('noel:' + k) ?? mem[k] ?? null } catch { return mem[k] ?? null } }, set: (k, v) => { mem[k] = String(v); try { localStorage.setItem('noel:' + k, v) } catch { /* trình duyệt chặn lưu trữ: nhớ tạm trong phiên này */ } } }
const sound = makeSound()

// ---- Cây và thiệp. Có máy chủ (server/server.mjs gắn data-chung = số chỗ treo): mọi người chung một cây.
// Không có máy chủ: thiệp nằm trong link, gộp với bản đã lưu của cùng cây
const shared = +document.documentElement.dataset.chung || 0, cap = shared || MAX_CARDS, maxText = shared ? 500 : MAX_TEXT, maxInk = shared ? 1500 : MAX_INK // không phải nhét vào link thì viết được dài hơn
let tree = newTree(), broken = false, lost = false, ver = 0
// Link của người đã treo thiệp mang mã tấm đó (?tu=): người nhận thấy nó ở chính giữa cây, có dây đèn viền quanh
const fromId = shared && location.search.match(/[?&]tu=([0-9a-f]{8})\b/)?.[1], from = () => fromId ? tree.cards.find(c => c.id === fromId) : undefined; let fromRead = false
const due = () => { const c = from(); return c && !fromRead && c !== mine() ? c : null }, tuLink = () => { const m = mine(); return location.origin + location.pathname + (m ? `?tu=${m.id}${dry ? '&dry' : ''}` : dry ? '?dry' : '') }
const net = async card => {
  const q = card ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: store.get('key'), card }) } : {}, res = await fetch(card ? 'thiep' : 'thiep?v=' + ver, { ...q, signal: AbortSignal.timeout(12000) })
  if (res.status === 204) return null; const o = await res.json(); if (!res.ok) throw Object.assign(Error(o.loi), { say: o.loi }); if (!card && o.v < ver) return null; ver = o.v; return o
}
if (shared) {
  tree.id = 'chung'; store.get('key') || store.set('key', hexId(16)); try { tree.cards = (await net()).cards } catch { lost = true }
} else {
  const h = location.hash.match(/^#cay=([\w-]+)$/)
  if (h) try { tree = await decode(h[1]); const old = store.get(tree.id); if (old) tree = merge(tree, await decode(old)) } catch { broken = true }
}
const mine = () => tree.cards.find(c => c.id === store.get('mine:' + tree.id))
const link = async () => shared ? tuLink() : location.href.split('#')[0] + '#cay=' + await encode(tree)
const save = async () => { if (shared) return history.replaceState(null, '', tuLink()); const s = await encode(tree); store.set(tree.id, s); history.replaceState(null, '', '#cay=' + s) }
addEventListener('hashchange', () => location.reload())
await Promise.all([loadArt(), document.fonts.load('40px Mynerve', 'Chúc ếữộả'), document.fonts.load('600 16px "Be Vietnam Pro"', 'ếữ'), document.fonts.load('560 60px "Phudu Variable"', 'áà')]).catch(() => {})

// ---- Renderer
let renderer
try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), powerPreference: 'high-performance', antialias: false }) } catch (e) {
  $('#hint').textContent = 'Trình duyệt này không mở được cảnh 3D. Hãy thử mở link bằng Chrome hoặc Safari mới hơn.'; $('#hint').classList.add('on'); $('#veil').style.zIndex = -1; throw e
}
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, .05, 900), W = await buildWorld(scene, renderer, small)
const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }))
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1)
// Nhoè hậu cảnh theo độ sâu, làm nét, nhoè tốc độ, méo hình khi sóng đi qua, hạt phim
const fx = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uBlur: { value: 0 }, uFlash: { value: 0 }, uRing: { value: -1 }, uT: { value: 0 }, uAsp: { value: 1 }, uPix: { value: new THREE.Vector2() }, uFar: { value: new THREE.Vector4(0, .1, 900, 0) }, uSharp: { value: .3 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,tDepth;uniform float uBlur,uFlash,uRing,uT,uAsp,uSharp;uniform vec2 uPix;uniform vec4 uFar;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
  float coc(vec2 u){float z=texture2D(tDepth,u).r;if(z>.99999)return .28;z=uFar.y*uFar.z/(uFar.z-z*(uFar.z-uFar.y));return smoothstep(uFar.x,uFar.x*2.6,z);}
  vec3 S(vec2 u){return min(texture2D(tDiffuse,u).rgb,vec3(12.));}
  void main(){vec2 c=vUv-.5,a=c*vec2(uAsp,1.);float r=length(a);vec2 uv=vUv;if(uRing>=0.){float q=(r-uRing*1.3)/.16;uv-=c/max(r,.05)*exp(-q*q)*.085*(1.-uRing);}
  vec3 o=vec3(0.);if(uBlur>.002){float j=h(vUv*91.),w=0.;for(int i=0;i<10;i++){float k=(float(i)+j)/10.,m=uBlur*k*smoothstep(.04,.62,r);vec2 d=(uv-.5);o+=vec3(S(.5+d*(1.-m*1.12)).r,S(.5+d*(1.-m)).g,S(.5+d*(1.-m*.88)).b);}o/=10.;}
  else{o=S(uv);float k=uFar.w>0.?coc(uv)*uFar.w:0.;
    if(k>.04){vec3 q=o;float w=1.,an=h(vUv*37.)*.7;for(int i=0;i<16;i++){float f=float(i),rr=sqrt((f+.5)/16.),t=f*2.39996+an;vec2 u=uv+vec2(cos(t)/uAsp,sin(t))*rr*k*.0052;float g=smoothstep(.05,.25,coc(u));vec3 e=S(u);g*=1.+min(2.,dot(e,vec3(.33)));q+=e*g;w+=g;}o=q/w;}
    else{vec3 n=S(uv+vec2(uPix.x,0.)),e=S(uv-vec2(uPix.x,0.)),t=S(uv+vec2(0.,uPix.y)),b=S(uv-vec2(0.,uPix.y));vec3 lo=min(o,min(min(n,e),min(t,b))),hi=max(o,max(max(n,e),max(t,b)));o=clamp(o+(o-(n+e+t+b)*.25)*uSharp,lo*.8,hi*1.15);}}
  o*=1.-.36*smoothstep(.42,1.05,r);o=mix(o,vec3(5.,4.3,3.4),uFlash*uFlash);o*=1.+(h(vUv*217.)-.5)*.07;gl_FragColor=vec4(max(o,0.),1.);}`,
}); { const f = fx.render.bind(fx); fx.render = (g, w, rd, ...a) => { fx.uniforms.tDepth.value = rd.depthTexture; f(g, w, rd, ...a) } }
comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(fx); comp.addPass(new OutputPass())
let dpr = min(devicePixelRatio, small ? 1.6 : 1.75), shift = 0
const resize = () => {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); bloom.setSize(w * dpr / 2, h * dpr / 2)
  cam.aspect = w / h; fx.uniforms.uAsp.value = w / h; fx.uniforms.uPix.value.set(1 / (w * dpr), 1 / (h * dpr)); U.uDpr.value = dpr
}
addEventListener('resize', resize); resize()

// ---- Thiệp treo trên cây
const SLOTS = [[-13, 6.4], [19, 8.7], [-35, 10.2], [40, 5.1], [3, 12.6], [-55, 5], [60, 9.6], [-28, 4], [28, 12.2], [80, 6.4], [-80, 8.2], [102, 11], [-104, 5.2], [125, 7.8], [-128, 10.8], [150, 5.2], [-152, 7.4], [174, 10], [-176, 4.6], [-66, 12],
  [0, 3.6], [18, 5.8], [-33, 12.4], [-39, 8], [45, 7.4], [63, 4.2], [69, 12.4], [-78, 6], [-78, 3.8], [84, 4.2], [99, 8.8], [-105, 8.2], [-126, 5.8], [126, 5.4], [-126, 3.6], [132, 10], [135, 12.4], [-147, 3.6], [150, 7.4], [168, 12.2]]
const hung = [], picks = [], PW = 2.5, PH = PW * CH / CW, DROP = .42
const cardGeo = new THREE.PlaneGeometry(PW, PH, 10, 1).translate(0, -PH / 2 - DROP, .02); { const p = cardGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .02 + .05 * (p.getX(i) / PW * 2) ** 2) } cardGeo.computeVertexNormals()
const HOLE = DROP + PH * 15 / CH
const strGeo = new THREE.CylinderGeometry(.014, .014, 1, 5), strMat = lum(new THREE.MeshStandardMaterial({ color: '#c8201c', roughness: .6 }))
const PX = small ? 1.25 : 2, paint = (h, done = 1) => { drawCard(h.ctx, h.card, PX, done); h.tex.needsUpdate = true }
// Tấm được gửi đổi chỗ với tấm ở giữa cây, chỉ trên máy người đang xem
const slotOf = card => { const f = from(); return !f ? card.slot ?? hung.length : card.id === f.id ? 0 : card.slot === 0 ? f.slot : card.slot }
// Cây càng đông thì thiệp càng thu nhỏ cho khỏi che cây; tấm được gửi vẫn giữ cỡ lớn. Lúc đọc thì ống kính lại gần hơn nên chữ vẫn to như nhau
const sizeOf = h => h.lamp ? 1.22 : lerp(1, .6, clamp((hung.length - 5) / 25)) * (from() ? .86 : 1)
const addCard = card => {
  const [da, y] = SLOTS[slotOf(card) % SLOTS.length], a = PI / 2 - da * PI / 180, gift = fromId && card.id === fromId, r = surf(y - 1.2) + (gift ? .56 : .42), g = new THREE.Group()
  const cv = Object.assign(document.createElement('canvas'), { width: CW * PX, height: CH * PX }), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const mat = lum(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: .2, normalMap: W.tex.paper_n, normalScale: new THREE.Vector2(.05, .05), roughness: .92, alphaTest: .5, side: 2 }), { pool: .2, lamp: .16 }), mesh = new THREE.Mesh(cardGeo, mat), arm = new THREE.Group(); mesh.castShadow = true
  for (const o of [-1, 1]) { const s = new THREE.Mesh(strGeo, strMat), x = PW * .36; s.scale.y = hypot(x, HOLE); s.position.set(o * x / 2, -HOLE / 2, .035); s.rotation.set(-.02, 0, o * Math.atan2(x, HOLE)); arm.add(s) }
  arm.add(mesh); g.add(arm); g.position.set(cos(a) * r, y + (gift ? 1.02 : .8), sin(a) * r); g.rotation.y = PI / 2 - a; scene.add(g)
  const h = { card, ctx: cv.getContext('2d'), tex, mat, mesh, arm, g, a, home: g.position.clone(), quat: g.quaternion.clone(), kick: 0, fly: null, k: 1 }; if (gift) { h.k = 1.22; h.lamp = fairy(PW, PH, -DROP - PH / 2, x => .02 + .05 * (x / PW * 2) ** 2); arm.add(h.lamp.g); h.lampAt = h.home.clone().add(V(cos(a) * .3, -(DROP + PH / 2) * h.k, sin(a) * .3)) }
  mesh.userData.h = h; hung.push(h); picks.push(mesh); g.scale.setScalar(h.k = sizeOf(h)); paint(h); return h
}
// Cây trống thì treo một tấm mẫu; tấm mẫu nhường chỗ ngay khi có thiệp thật
const drop = h => { scene.remove(h.g); if (h.lamp) U.uLamp.value.w = 0; h.tex.dispose(); h.mat.dispose(); hung.splice(hung.indexOf(h), 1); picks.splice(picks.indexOf(h.mesh), 1) }
const syncCards = () => { let fresh = []; for (const h of [...hung]) if (!tree.cards.some(c => c.id === h.card.id)) drop(h); for (const c of tree.cards) { const h = hung.find(h => h.card.id === c.id); if (!h) fresh.push(addCard(c)); else if (h.card.rev !== c.rev) { h.card = c; paint(h) } } if (!hung.length) sample(); return fresh }
const sample = () => addCard({ ...newCard(), stock: 1, ink: 2, text: 'Chúc bạn một mùa Giáng sinh ấm áp bên những người thương.', name: 'Cây thông' })
syncCards(); for (const h of hung) h.g.scale.setScalar(h.k = sizeOf(h))

// ---- Trạng thái: plug -> film -> tree <-> read
let mode = 'plug', t0 = 0, clock = 0, last = performance.now(), focus = -1, replay = null, move = null, seen = store.get('seen')
const orb = { a: PI / 2, e: 0, z: 1, va: 0, idle: true }, cur = { pos: V(), look: V(), up: Y.clone(), fov: 45 }
const treePose = () => {
  const h = homePose(), d = h.pos.clone().sub(h.look), R = d.length() * orb.z, e = Math.asin(d.y / d.length()) + orb.e, p = V(cos(orb.a) * cos(e) * R, h.look.y + sin(e) * R, sin(orb.a) * cos(e) * R)
  p.y = max(p.y, ground(p.x, p.z) + 1.3); return { ...h, pos: p }
}
const readPose = h => {
  const long = h.card.text.length > 160, w = PW * h.k, l = PH * h.k, c = h.home.clone().add(V(0, -DROP * h.k - l / 2, 0)), n = V(cos(h.a), 0, sin(h.a)), f = 40, t = tan(f * PI / 360), d = max(l / 2 / t / .56, w / 2 / (t * innerWidth / innerHeight) / (h.lamp ? long ? .9 : .8 : long ? .97 : .86))
  return { pos: c.clone().addScaledVector(n, d).add(V(0, .1 - d * .05, 0)), look: c.add(V(0, -d * t * .16, 0)), up: Y, fov: f }
}
const go = (to, dur = 1.7) => { move = { from: { pos: cur.pos.clone(), look: cur.look.clone(), up: cur.up.clone(), fov: cur.fov }, to, t: 0, dur: reduce ? .01 : dur } }
const ease = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2

// ---- Kéo phích cắm: chuyển động nằm trong mặt phẳng chứa trục cắm N và phương thẳng đứng
const plug = { a: .66, y: -.25, va: 0, vy: 0, ta: .66, ty: -.25, drag: null, seat: -1, lag: V() }
const side = V(-N.z, 0, N.x), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(side, OUT), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = V()
const aim = e => ray.setFromCamera(ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam)
const onPlane = e => { aim(e); if (!ray.ray.intersectPlane(plane, hit)) return null; hit.sub(OUT); return { a: hit.dot(N), y: hit.y } }
const seat = () => { if (plug.seat >= 0 || mode !== 'plug') return; plug.seat = 0; plug.from = [plug.a, plug.y]; plug.drag = null; sound.start(); $('#intro').inert = true; $('#hint').classList.remove('on') }
const stepPlug = (dt, now) => {
  if (plug.seat >= 0) { plug.seat = min(1, plug.seat + dt / .17); const k = plug.seat ** 2; plug.a = lerp(plug.from[0], SEAT, k); plug.y = lerp(plug.from[1], 0, min(1, k * 2)); if (plug.seat === 1 && mode === 'plug') startFilm() } else {
    let ta = plug.ta, ty = plug.ty
    if (!plug.drag) { const n = reduce ? 0 : max(0, sin(now * 1.15)) ** 6; ta = .66 - .17 * n; ty = -.25 + .15 * n } // tự nhích về phía ổ để gợi ý
    else if (ta < .36 && abs(ty) < .2) ty *= smooth(.12, .36, ta)
    if (abs(plug.y) > .05) ta = max(ta, .125); const k = 1 - exp(-dt * (plug.drag ? 24 : 5)), na = lerp(plug.a, clamp(ta, .02, 1.25), k), ny = lerp(plug.y, clamp(ty, -.62, .62), k)
    plug.va = (na - plug.a) / dt; plug.vy = (ny - plug.y) / dt; plug.a = na; plug.y = ny
    if (plug.drag) { sound.hum(smooth(.6, .08, hypot(plug.a, plug.y)) || clamp(1 - hypot(plug.a, plug.y) / .6)); if (plug.a < .1 && abs(plug.y) < .05) seat() }
  }
  plug.lag.lerp(V(-N.x * plug.va, -plug.vy, -N.z * plug.va).multiplyScalar(.09), 1 - exp(-dt * 9)); placePlug()
}
const placePlug = () => { W.plug.position.copy(OUT).addScaledVector(N, plug.a); W.plug.position.y += plug.y; W.setCord(W.plug.position, plug.lag) }

// ---- Phim
const ui = { home(on, again) { const h = $('#home'); h.classList.toggle('on', on); h.classList.toggle('again', !!again); h.inert = !on }, reader(on) { $('#reader').classList.toggle('on', on); $('#reader').inert = !on } }
const startFilm = () => { mode = 'film'; t0 = clock; plug.a = SEAT; plug.y = 0; plug.lag.set(0, 0, 0); placePlug(); sound.film(); if (reduce) return cutTo(); setTimeout(() => { if (mode === 'film') $('#skip').hidden = false }, seen ? 300 : 2500) }
const cutTo = () => { const v = $('#veil'); v.classList.remove('off'); sound.skip(); setTimeout(() => { arrive(); v.classList.add('off') }, 420) }
const arrive = () => { if (mode !== 'film') return; mode = 'tree'; t0 = clock - 60; $('#skip').hidden = true; store.set('seen', '1'); refresh(); ui.home(true); orb.a = PI / 2; orb.e = 0; plug.va = 0; pull() }
const refresh = () => {
  const n = tree.cards.length, m = mine(), full = n >= cap && !m, d = due()
  $('#lead').textContent = shared ? lost ? 'Chưa lấy được các tấm thiệp vì mạng chập chờn. Trang đang thử lại.' : d ? `${d.name || 'Có người'} gửi bạn một tấm thiệp. Nó đang sáng đèn ngay giữa cây.` : m ? `Thiệp của bạn đã ở trên cây${n > 1 ? `, cùng ${n - 1} tấm khác` : ''}. Gửi link để thêm người tới treo.` : full ? `Cây đã kín ${n} tấm thiệp. Bạn vẫn có thể đọc từng tấm.` : n ? `Cây đang giữ ${n} tấm thiệp. Đến lượt bạn viết một tấm và treo lên.` : 'Cây chưa có thiệp của ai. Viết tấm đầu tiên rồi gửi link cho mọi người.' : broken ? 'Link bị cắt mất một đoạn nên không đọc được thiệp cũ. Bạn có thể bắt đầu một cây mới ngay tại đây.' : m ? `Thiệp của bạn đã ở trên cây${n > 1 ? `, cùng ${n - 1} tấm khác` : ''}. Gửi link đi để người tiếp theo treo thêm.` : full ? `Cây đã kín ${n} tấm thiệp. Mở trang này không kèm link để trồng một cây mới.` : n ? `Cây đang giữ ${n} tấm thiệp. Đến lượt bạn viết một tấm và treo lên.` : 'Cây chưa có thiệp của ai. Viết tấm đầu tiên rồi gửi link cho người tiếp theo.'
  $('#write span').textContent = m ? 'Sửa thiệp' : 'Viết thiệp'; $('#write').disabled = full; $('#write').classList.toggle('primary', !m && !d); $('#send').classList.toggle('primary', !!m && !d)
  $('#read').classList.toggle('primary', !!d); $('#read span').textContent = d?.name ? `Đọc thiệp của ${d.name}` : 'Đọc thiệp'
  const row = $('#home .row'), first = $(d ? '#read' : '#write'); if (row.firstElementChild !== first) row.append(...(d ? ['#read', '#write', '#send'] : ['#write', '#send', '#read']).map($))
}
// Cây chung: khi đang ngắm cây thì vài giây hỏi máy chủ một lần, thiệp mới treo lên ngay trước mắt
const TIP = $('#tip').textContent; let tipT = 0
const pull = async () => {
  if (!shared || document.hidden || mode !== 'tree') return
  try { const o = await net(); lost = false; if (o) tree.cards = o.cards } catch { lost ||= !ver; return }
  if (mode !== 'tree') return
  const fresh = syncCards(); refresh(); if (!fresh.length) return
  for (const h of fresh) h.kick = 1; sound.chime(); const who = fresh.at(-1).card.name
  $('#tip').textContent = fresh.length > 1 ? `${fresh.length} tấm thiệp vừa được treo lên cây.` : `${who || 'Ai đó'} vừa treo một tấm thiệp lên cây.`; clearTimeout(tipT); tipT = setTimeout(() => { $('#tip').textContent = TIP }, 9000)
}
if (shared) setInterval(pull, 8000)
$('#skip').onclick = cutTo; $('#plugin').onclick = seat
$('#mute').onclick = () => { const m = !sound.muted; sound.mute(m); store.set('mute', m ? 1 : ''); label() }
const label = () => { $('#mute').setAttribute('aria-label', sound.muted ? 'Bật tiếng' : 'Tắt tiếng'); $('#mute use').setAttribute('href', sound.muted ? '#i-off' : '#i-on') }
if (store.get('mute')) sound.mute(true); label()

// ---- Đọc thiệp
const open = i => { focus = (i + hung.length) % hung.length; const h = hung[focus]; if (h.lamp) fromRead = true; if (mode !== 'read') { mode = 'read'; ui.home(false); ui.reader(true) } go(() => readPose(h), 1.8); replay = reduce ? null : { h, t: -1.15 }; if (!reduce) paint(h, .0001); $('#who').textContent = h.card.name ? `Thiệp của ${h.card.name}` : 'Thiệp không ký tên'; $('#nth').textContent = `Tấm ${focus + 1} trên ${hung.length}`; $('#say').textContent = h.card.text || 'Thiệp này được viết tay.'; for (const b of ['#prev', '#next']) $(b).disabled = hung.length < 2 }
const endReplay = () => { if (replay) paint(replay.h); replay = null }
const leave = () => { if (mode !== 'read') return; endReplay(); mode = 'tree'; orb.a = Math.atan2(cur.pos.z, cur.pos.x); orb.e = 0; orb.z = 1; focus = -1; go(treePose, 1.6); ui.reader(false); ui.home(true, true); refresh() }
$('#read').onclick = () => { const d = due(); open(d ? hung.findIndex(h => h.card.id === d.id) : 0) }; $('#prev').onclick = () => { endReplay(); open(focus - 1) }; $('#next').onclick = () => { endReplay(); open(focus + 1) }; $('#back').onclick = leave
addEventListener('keydown', e => { if (mode === 'read') { if (e.key === 'Escape') leave(); if (e.key === 'ArrowLeft') $('#prev').click(); if (e.key === 'ArrowRight') $('#next').click() } })

// ---- Con trỏ trên cảnh 3D
const gl = $('#gl'), touch = new Map(); let down = null, pinch = 0
gl.addEventListener('pointerdown', e => {
  gl.setPointerCapture(e.pointerId); touch.set(e.pointerId, e); down = { x: e.clientX, y: e.clientY, moved: false }
  if (mode === 'plug' && plug.seat < 0) { const p = onPlane(e); if (p && hypot(p.a - plug.a - .12, p.y - plug.y) < .42) { plug.drag = { a: plug.a - p.a, y: plug.y - p.y }; plug.ta = plug.a; plug.ty = plug.y; sound.start(); gl.className = 'grabbing' } }
})
gl.addEventListener('pointermove', e => {
  if (mode === 'plug') { const p = onPlane(e); if (!p) return; if (plug.drag) { plug.ta = p.a + plug.drag.a; plug.ty = p.y + plug.drag.y } else gl.className = hypot(p.a - plug.a - .12, p.y - plug.y) < .3 ? 'grab' : ''; return }
  if (!touch.has(e.pointerId)) { if (mode === 'tree') { aim(e); gl.className = ray.intersectObjects(picks)[0] ? 'point' : 'grab' } return }
  const o = touch.get(e.pointerId), dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; touch.set(e.pointerId, e); if (hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true
  if (mode !== 'tree') return
  if (touch.size > 1) { const [a, b] = [...touch.values()], d = hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) orb.z = clamp(orb.z * pinch / d, .5, 1.15); pinch = d; return }
  if (down.moved) { orb.idle = false; orb.va = dx * 5.4 / max(700, innerWidth); orb.a += orb.va; orb.e = clamp(orb.e + dy * .0028, -.1, .75); gl.className = 'grabbing' }
})
const up = e => {
  touch.delete(e.pointerId); pinch = 0; gl.className = mode === 'tree' ? 'grab' : ''
  if (plug.drag) { const near = plug.a < .3 && abs(plug.y) < .16; plug.drag = null; sound.hum(0); if (near) seat() }
  if (down && !down.moved && e.type === 'pointerup' && (mode === 'tree' || mode === 'read')) { aim(e); const h = ray.intersectObjects(picks)[0]?.object.userData.h; if (h) { if (hung.indexOf(h) !== focus) { endReplay(); open(hung.indexOf(h)) } } else leave() }
}
gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up)
gl.addEventListener('wheel', e => { if (mode === 'tree') orb.z = clamp(orb.z * exp(e.deltaY * .0009), .5, 1.15) }, { passive: true })

// ---- Bàn viết thiệp
let draft = null, live = null, penT = 0
const pad = $('#pad'), pc = pad.getContext('2d'), pen = $('#pen'), txt = $('#text'), wr = $('#writer'); txt.maxLength = maxText
const swatches = (el, name, list) => { el.insertAdjacentHTML('beforeend', list.map((c, i) => `<label><input type="radio" name="${name}" value="${i}"><span style="--c:${c[0]}"></span></label>`).join('')); [...el.querySelectorAll('input')].forEach((n, i) => n.setAttribute('aria-label', list[i][1])) }
document.documentElement.style.setProperty('--paper', `url(${art.paper.src})`); swatches($('#inks'), 'ink', INKS.map((c, i) => [c, 'Mực ' + ['xanh đen', 'đỏ', 'trắng', 'vàng'][i]])); swatches($('#stocks'), 'stock', STOCKS.map(s => [s.paper, 'Thiệp ' + s.name]))
const typing = () => $('[name=mode]:checked').value === 'type'
// Bút nghiêng về phía vai người viết; chạm bằng ngón tay thì dựng ngược lên cho khỏi bị tay che. Bóng toả ra từ đúng đầu ngòi, theo đèn trên trái
let penA = 24
const penAt = (x, y, tilt = 0, lift = 0) => {
  const A = (penA + tilt) * PI / 180, bx = cos(A) + .2, by = sin(A) + .3, s = $('#shade'), q = s.getBoundingClientRect()
  pen.style.transform = `translate(${x}px,${y - lift}px) rotate(${penA + tilt}deg)`; s.firstElementChild.style.transform = `translate(${x - q.left + lift * .4}px,${y - q.top + lift * .7}px) rotate(${Math.atan2(by, bx)}rad) scaleX(${hypot(bx, by)})`
}
const redraw = () => {
  drawCard(pc, live ? { ...draft, strokes: [...draft.strokes, live] } : draft, 2)
  const ink = maxInk - inkCount(draft), nT = maxText - [...draft.text].length, ty = typing()
  $('#ink').style.cssText = `--i:${draft.ink};clip-path:inset(0 ${lerp(82, 20, max(.03, ink / maxInk))}% 0 0)`
  $('#left').textContent = ty ? `Còn ${nT} ký tự` : ink <= 0 ? 'Bút đã hết mực. Bỏ bớt nét nếu muốn viết thêm.' : draft.strokes.length ? `Mực còn ${Math.ceil(ink / maxInk * 100)}%` : 'Dùng chuột hoặc ngón tay viết thẳng lên thiệp'
  $('#undo').disabled = !draft.strokes.length || ty; $('#clear').disabled = !draft.strokes.length && !draft.text; $('#hang').disabled = !draft.strokes.length && !draft.text.trim()
  if (ty) { const q = pad.getBoundingClientRect(), k = q.width / CW, L = layout(pc, draft.text), fs = max(16, L.size * k); Object.assign(txt.style, { fontSize: fs + 'px', lineHeight: L.lh * k + 'px', padding: `${L.y * k}px ${34 * k}px 0` }); const p = caret(pc, draft.text, txt.selectionEnd ?? 99), j = sin(++penT * 2.4) * 2.5; pc.setTransform(2, 0, 0, 2, 0, 0); penA = 24; penAt(q.left + p.x * k + 2, q.top + p.y * k, j, 0); pen.classList.add('on') }
}
const setMode = () => { const ty = typing(); wr.classList.toggle('draw', !ty); txt.tabIndex = ty ? 0 : -1; pen.classList.toggle('on', ty); if (ty) txt.focus(); redraw() }
const edit = () => {
  const m = mine(); draft ??= m ? structuredClone(m) : JSON.parse(store.get('draft:' + tree.id) || 'null') || newCard(); $('#name').value = draft.name; txt.value = draft.text
  $(`[name=ink][value="${draft.ink}"]`).checked = $(`[name=stock][value="${draft.stock}"]`).checked = true; $(`[name=mode][value=${draft.text && !draft.strokes.length ? 'type' : 'draw'}]`).checked = true
  wr.classList.remove('fly'); wr.showModal(); setMode()
}
const keep = () => store.set('draft:' + tree.id, JSON.stringify(draft))
$('#write').onclick = edit
wr.addEventListener('scroll', () => typing() && redraw()); wr.addEventListener('change', e => { const { name, value } = e.target; if (name === 'mode') return setMode(); if (name === 'ink') draft.ink = +value; if (name === 'stock') { const old = STOCKS[draft.stock].ink; draft.stock = +value; const ink = STOCKS[+value].ink; if (draft.ink === old) { draft.ink = ink; draft.strokes.forEach(s => { if (s.ink === old) s.ink = ink }); $(`[name=ink][value="${ink}"]`).checked = true } } keep(); redraw() })
txt.addEventListener('input', () => { draft.text = txt.value; keep(); redraw() }); for (const k of ['keyup', 'click']) txt.addEventListener(k, () => redraw())
$('#name').addEventListener('input', e => { draft.name = e.target.value; keep(); redraw() }); $('#name').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#hang').click() } })
$('#undo').onclick = () => { draft.strokes.pop(); keep(); redraw() }; $('#clear').onclick = () => { draft.strokes = []; draft.text = txt.value = ''; keep(); redraw() }
const xy = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * CH, e.clientX, e.clientY] }
let tilt = 0
pad.addEventListener('pointerdown', e => { if (typing() || live) return; e.preventDefault(); if (inkCount(draft) >= maxInk) return redraw(); pad.setPointerCapture(e.pointerId); const [x, y, px, py] = xy(e); live = { ink: draft.ink, pts: [x, y], id: e.pointerId }; pen.classList.add('on'); penA = e.pointerType === 'touch' ? -48 : 24; penAt(px, py, tilt); redraw() })
pad.addEventListener('pointermove', e => {
  if (typing()) return; const [, , px, py] = xy(e); tilt = lerp(tilt, clamp(e.movementX * .5 - e.movementY * .3, -7, 7), .12); if (e.pointerType !== 'touch') penA = 24; penAt(px, py, tilt, live ? 0 : 9); if (e.pointerType !== 'touch') pen.classList.add('on'); if (!live || live.id !== e.pointerId) return
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [x, y] = xy(q), p = live.pts; if (hypot(x - p.at(-2), y - p.at(-1)) > .9) p.push(clamp(x, 0, CW), clamp(y, 0, CH)) } redraw()
})
const lift = e => { if (!live || live.id !== e.pointerId) return; const pts = simplify(live.pts), room = maxInk - inkCount(draft); draft.strokes.push({ ink: live.ink, pts: pts.slice(0, room * 2) }); live = null; if (e.pointerType === 'touch') pen.classList.remove('on'); keep(); redraw() }
pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift); pad.addEventListener('pointerleave', () => { if (!live && !typing()) pen.classList.remove('on') })
$('#hang').onclick = async () => {
  const old = mine(); let c = { ...draft, text: draft.text.trim(), name: draft.name.trim() }
  if (shared) {
    $('#hang').disabled = true; $('#left').textContent = 'Đang treo thiệp lên cây'
    try { const o = await net(c); lost = false; tree.cards = o.cards; c = o.cards.find(x => x.id === o.id) } catch (e) { $('#hang').disabled = false; $('#left').textContent = e.say ?? 'Mạng chập chờn nên thiệp chưa lên cây. Chữ vẫn còn đây, bấm lại nhé.'; return }
  } else if (old) { c.rev = old.rev + 1 & 255; tree.cards[tree.cards.indexOf(old)] = c } else tree.cards.push(c)
  store.set('mine:' + tree.id, c.id); store.set('draft:' + tree.id, 'null'); draft = null; broken = false; await save(); pen.classList.remove('on'); wr.classList.add('fly'); setTimeout(() => wr.close(), reduce ? 0 : 260)
  syncCards(); const h = hung.find(h => h.card.id === c.id); h.card = c; paint(h)
  const k = hung.indexOf(h); mode = 'read'; focus = k; ui.home(false); replay = null
  if (!reduce) { const f = V(0, 0, -1).applyQuaternion(cam.quaternion); h.fly = { t: 0, pos: cam.position.clone().addScaledVector(f, 4.2).add(V(0, 1.1, 0)), quat: cam.quaternion.clone() } }
  go(() => { const p = readPose(h); p.pos.addScaledVector(V(cos(h.a), 0, sin(h.a)), 3.4); return p }, 2.3); setTimeout(() => { share(true) }, reduce ? 200 : 3900)
}

// ---- Gửi link
const share = async just => {
  const n = tree.cards.length; $('#st').textContent = just ? 'Thiệp đã lên cây' : shared ? 'Rủ thêm người tới treo thiệp' : 'Gửi cho người tiếp theo'
  $('#fine').hidden = !!shared; $('#sinfo').textContent = shared && mine() ? 'Ai mở link này sẽ thấy tấm thiệp của bạn sáng đèn ngay giữa cây. Họ cũng đọc được các tấm khác và treo thêm tấm của mình.' : shared ? 'Ai mở link này cũng thấy cùng một cây và treo được một tấm thiệp. Thiệp mới hiện ra ngay cho mọi người.' : n ? `Link này mang theo ${n > 1 ? `cả ${n} tấm thiệp` : 'tấm thiệp của bạn'}. Người nhận sẽ tự cắm điện, đọc thiệp rồi treo thêm tấm của họ.` : 'Cây chưa có thiệp nào. Người nhận sẽ là người treo tấm đầu tiên.'
  $('#url').value = n ? await link() : location.href.split('#')[0]; $('#copy span').textContent = 'Chép link'; $('#native').hidden = !navigator.share; $('#share').showModal()
}
$('#send').onclick = () => share(); $('#url').onfocus = e => e.target.select()
$('#copy').onclick = async () => { const i = $('#url'); try { await navigator.clipboard.writeText(i.value); $('#copy span').textContent = 'Đã chép link' } catch { i.focus(); i.select(); $('#copy span').textContent = document.execCommand('copy') ? 'Đã chép link' : 'Hãy chép link ở ô trên' } }
$('#native').onclick = () => navigator.share({ title: 'Cắm điện giúp cây thông này nhé', url: $('#url').value }).catch(() => {})
$('#share').addEventListener('close', () => { if (mode === 'read') leave() })

// ---- Vòng lặp
const look = V(), hp = V(); let frozen = null, slow = 0, fast = 0, starA = PI / 2, near = 0
const frame = (dt, real) => {
  if (mode === 'plug') stepPlug(dt, clock)
  const t = frozen ?? (mode === 'plug' ? -1 : clock - t0), f = film(t), P = mode === 'plug' ? stagePose() : mode === 'film' ? filmPose(t) : null
  if (mode === 'film' && t > T.end - 1.1 && !$('#home').classList.contains('on')) { refresh(); ui.home(true); $('#skip').hidden = true }
  if (mode === 'film' && t >= T.end && frozen === null) arrive()
  if (P) { cur.pos.copy(P.pos); cur.look.copy(P.look); cur.up.copy(P.up); cur.fov = P.fov }
  if (mode === 'tree' && !touch.size && !move) { orb.va *= exp(-dt * 2.6); orb.a += orb.va * dt * 60 + (orb.idle && !reduce ? dt * .018 * smooth(0, 3, t - T.end) : 0) }
  if (mode === 'tree' || mode === 'read') {
    const Q = move ? move.to() : mode === 'tree' ? treePose() : null
    if (move) { move.t += dt; const k = ease(clamp(move.t / move.dur)), A = move.from; cylMix(A.pos, Q.pos, k, cur.pos); const da = abs(Math.atan2(sin(Math.atan2(Q.pos.z, Q.pos.x) - Math.atan2(A.pos.z, A.pos.x)), cos(Math.atan2(Q.pos.z, Q.pos.x) - Math.atan2(A.pos.z, A.pos.x)))); const out = 1 + sin(k * PI) * da * .16; cur.pos.x *= out; cur.pos.z *= out; cur.look.lerpVectors(A.look, Q.look, k); cur.fov = lerp(A.fov, Q.fov, k); cur.up.copy(Y); if (move.t >= move.dur && mode === 'tree') move = null } else if (Q) { cur.pos.copy(Q.pos); cur.look.copy(Q.look); cur.fov = Q.fov; cur.up.copy(Y) }
  }
  const wide = innerWidth / innerHeight > 1 && innerWidth > 760, want = wide && (mode === 'tree' || mode === 'film' && t > T.boom) ? .17 : 0
  shift = mode === 'film' ? want * smooth(T.boom + 1.2, T.end - .4, t) : frozen !== null ? want : lerp(shift, want, 1 - exp(-dt * 3.4))
  cam.position.copy(cur.pos); cam.up.copy(cur.up); cam.lookAt(cur.look); cam.fov = cur.fov; cam.near = mode === 'plug' || t < 2 ? .05 : .15; shift > .0005 ? cam.setViewOffset(innerWidth, innerHeight, -shift * innerWidth, 0, innerWidth, innerHeight) : cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  U.uPx.value = innerHeight * dpr / (2 * tan(cur.fov * PI / 360)); U.uTime.value = frozen ?? clock; U.uFilm.value = t
  at(f.s, hp); let hi = f.head
  // chớp nhẹ khi thiệp vừa treo xong
  for (const h of hung) {
    h.k = lerp(h.k, sizeOf(h), 1 - exp(-dt * 1.6)); if (!h.fly) h.g.scale.setScalar(h.k)
    if (h.fly) { const F = h.fly, k = clamp((F.t += dt) / 2.1), e = ease(k); h.g.position.lerpVectors(F.pos, h.home, e).addScaledVector(Y, sin(e * PI) * 1.6); h.g.quaternion.slerpQuaternions(F.quat, h.quat, e); h.g.scale.setScalar(lerp(.62, h.k, e)); if (k === 1) { h.fly = null; h.kick = 1; sound.chime() } }
    h.kick *= exp(-dt * .9); const w = f.waveI && f.wave < 60 ? f.waveI * .5 : 0; h.arm.rotation.z = reduce ? 0 : sin(clock * 1.25 + h.a * 5) * .025 + sin(clock * 5.2) * h.kick * .26; h.arm.rotation.x = -w + sin(clock * .9 + h.a * 3) * .012
    const g = mode === 'read' && hung[focus] === h ? .4 : .2; if (h.lamp) { const k = h.lamp.uLit.value = clamp((t - T.end + 2) / 1.8); U.uLamp.value.set(h.lampAt.x, h.lampAt.y, h.lampAt.z, k) } h.mat.emissiveIntensity = lerp(h.mat.emissiveIntensity, g, 1 - exp(-dt * 4)); if (h.kick > .02) { hp.copy(h.home); hi = max(hi, h.kick * 1.1) }
  }
  if (replay) { replay.t += dt; const h = replay.h, n = inkCount(h.card) + (h.card.text.length + h.card.name.length) * 3, d = clamp(n / 130, 1.2, 6); if (replay.t > 0) paint(h, max(.0001, replay.t / d)); if (replay.t >= d) endReplay() }
  U.uHead.value = f.v; U.uHeadS.value = t < .15 ? -1 : t > T.hush ? 999 : f.s; U.uHeadPos.value.copy(hp); U.uHeadI.value = mode === 'plug' ? 0 : hi; near = frozen !== null ? +(focus >= 0) : lerp(near, +(mode === 'read'), 1 - exp(-dt * 2)); renderer.toneMappingExposure = lerp(1.15, .8, near); U.uLights.value = f.lights * lerp(1, .5, near); // lại gần thì khép khẩu độ như mắt người
   U.uTree.value = f.v > 0 ? min(1, f.v) * f.lights : 0
  U.uStar.value = f.star; U.uWave.value = f.wave; U.uWaveI.value = f.waveI; U.uStage.value = mode === 'plug' ? 1 : clamp(1 - (t - 1.2) / .8); W.stage.intensity = mode === 'plug' ? 5 : 5 * U.uStage.value
  W.dome.visible = f.waveI > .004 && f.wave > .3; W.dome.scale.setScalar(max(.01, f.wave)); W.beam.visible = t > T.boom - .02 && t < T.boom + .7; W.beam.material.uniforms.uB.value = W.beam.visible ? exp(-max(0, t - T.boom) * 6) : 0
  W.bolts(t, hp, f.s, cam.position, mode === 'film' && t < T.hush ? min(1.2, hi) * (t < .5 ? .4 : 1) : 0)
  starA = lerp(starA, starA + Math.atan2(sin(Math.atan2(cam.position.z, cam.position.x) - starA), cos(Math.atan2(cam.position.z, cam.position.x) - starA)), frozen !== null ? 1 : 1 - exp(-dt * 2)); W.star.rotation.y = PI / 2 - starA; W.sky.position.set(0, 0, 0)
  const X = fx.uniforms; X.uBlur.value = mode === 'film' ? f.blur : 0; X.uFlash.value = mode === 'film' ? f.flash : 0; X.uT.value = clock % 7; bloom.strength = .34 - .1 * f.waveI; X.uFar.value.set(max(30, cur.pos.length() * 1.25), cam.near, cam.far, small || t < 0 ? 0 : 1); const rg = (t - 16.05) / .8; X.uRing.value = mode === 'film' && rg > 0 && rg < 1 ? rg : -1
  hide || comp.render(dt)
  // Máy yếu thì hạ độ phân giải thay vì để giật
  if (real > .024) slow++; else if (real < .0175) slow = max(0, slow - .5); if (slow > 26 && dpr > .75 && mode !== 'plug' | slow > 60) { dpr = max(.75, dpr * .82); slow = 0; resize() }
}
const loop = now => { const real = (now - last) / 1000; last = now; const dt = clamp(real, .001, .1); if (frozen === null) clock += clamp(real, 0, .25); frame(dt, document.hidden ? 0 : real); sound.tick() }
document.addEventListener('visibilitychange', () => { sound.pause(document.hidden); last = performance.now() })

// ---- Dựng xong mới kéo màn: biên dịch shader và nạp GPU trước để phim không khựng
placePlug(); renderer.shadowMap.needsUpdate = true
mark('built')
// Môi trường giữ chỗ và đích vẽ phải giống lúc chạy thật, nếu không mọi shader bị biên dịch lại giữa phim
const pm = new THREE.PMREMGenerator(renderer), envOf = s => pm.fromScene(s, .008, .3, 900, { size: small ? 128 : 256, position: V(2.5, 5.5, 13.6) }), env0 = envOf(new THREE.Scene()); scene.environment = env0.texture
renderer.setRenderTarget(comp.renderTarget1); dry || await renderer.compileAsync(scene, cam).catch(() => {}); renderer.setRenderTarget(null); mark('compiled')
{
  // Quả châu, vỏ ổ điện, ruy băng phản chiếu chính khung cảnh đã sáng đèn
  const m = mode; mode = 'tree'; t0 = -60; frame(.016, 0); mark('frame1'); cam.clearViewOffset(); W.star.visible = false
  if (!dry) { scene.environment = envOf(scene).texture; env0.dispose() } pm.dispose(); W.star.visible = true; mark('env')
  frame(.016, 0); mode = m; t0 = 0; slow = 0; shift = 0; plug.a = .66; plug.y = -.25 }
renderer.setAnimationLoop(loop); $('#veil').classList.add('off')
const nc = tree.cards.length; $('#hint').classList.remove('on'); setTimeout(() => { const d = due(); $('#hint').textContent = d ? `${d.name || 'Có người'} gửi bạn một tấm thiệp, đang đợi trong bóng tối. Kéo phích cắm vào ổ điện.` : nc ? `Có ${nc} tấm thiệp đang đợi trong bóng tối. Kéo phích cắm vào ổ điện.` : 'Kéo phích cắm vào ổ điện'; if (plug.seat < 0) $('#hint').classList.add('on') }, 900)
if (import.meta.env.DEV) window.noel = { seek(t) { frozen = t; clock = t + 5; t0 = 5; mode = t < 0 ? 'plug' : t >= T.end ? 'tree' : 'film'; plug.a = t < 0 ? plug.a : SEAT; plug.y = t < 0 ? plug.y : 0; plug.seat = t < 0 ? -1 : 1; placePlug(); frame(.05, 0); slow = 0 }, stop() { renderer.setAnimationLoop(null) }, step(dt, n = 1) { frozen = null; hide = true; while (n--) { clock += dt; frame(dt, 0) } hide = dry }, ms(n) { for (const t of [comp.renderTarget1, comp.renderTarget2]) { t.samples = n; t.dispose() } }, still(t) { this.seek(t); const c = $('#gl'), i = document.querySelector('#stillimg') ?? Object.assign(document.createElement('img'), { id: 'stillimg' }); i.src = c.toDataURL('image/jpeg', .95); i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; c.after(i); c.style.visibility = 'hidden' }, play() { frozen = null; renderer.setAnimationLoop(loop) }, scene, renderer, cam, comp, THREE, OUT, W, fx, bloom, hung, layout, open, edit, arrive() { mode = 'film'; arrive() }, get mode() { return mode } }
