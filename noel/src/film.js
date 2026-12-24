// Đường dây điện + dòng thời gian của đoạn phim. Mọi thứ ở đây là hàm thuần của t (giây kể từ lúc cắm điện).
import { Vector3, CubicBezierCurve3, CatmullRomCurve3 } from 'three'
const { sin, cos, PI, min, max, exp, hypot, atan2, floor, abs } = Math
export const TAU = 2 * PI
export const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => min(b, max(a, x))
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }

// ---- Hình dạng cây: dây đèn quấn đúng 6.5 vòng, bán kính giảm đều theo v (0 gốc, 1 ngọn)
export const TREE = { H: 24, y0: 1.7, y1: 22.4, r0: 8.35, r1: .55, turns: 6.5, th0: 2.3, gap: 1.08 }
export const vOf = y => (y - TREE.y0) / (TREE.y1 - TREE.y0)
export const surf = y => max(.12, lerp(TREE.r0, TREE.r1, vOf(y)) - .2)
export const spiral = (v, o = new Vector3()) => {
  const r = lerp(TREE.r0, TREE.r1, v), a = TREE.th0 + TAU * TREE.turns * v
  return o.set(cos(a) * r, lerp(TREE.y0, TREE.y1, v), sin(a) * r)
}

// Dây đèn không chạy thẳng: võng xuống giữa hai cành đỡ, chỗ đỡ thì nhô ra
const H1 = n => { const s = Math.sin(n * 91.7) * 43758.55; return s - floor(s) }
export const drape = (v, p) => {
  const u = TAU * TREE.turns * (TREE.r0 * v - (TREE.r0 - TREE.r1) / 2 * v * v) / 2.6, i = floor(u), f = u - i, k = 4 * f * (1 - f), r = hypot(p.x, p.z) || 1, e = lerp(H1(i), H1(i + 1), f * f * (3 - 2 * f))
  const d = (.16 - k * .26 * H1(i + 7) + (e - .5) * .3) * min(1, r * .5) / r; p.x += p.x * d; p.z += p.z * d; p.y += (e - .5) * .36 - k * (.2 + .34 * H1(i + 3)) * min(1, .35 + r * .12); return p
}

// ---- Mặt tuyết
const h2 = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s) }
export const noise = (x, y) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g)
  return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), w)
}
export const ground = (x, z) => {
  const r = hypot(x, z)
  return .7 * exp(-r * r / 90) + noise(x * .19 + 3, z * .19) * 1.15 + noise(x * .5 + 9, z * .5) * .3 + (1 - abs(noise(x * .34 + z * .12, z * .16 + 4) * 2 - 1)) ** 3 * .34 + noise(x * 1.3, z * 1.3 + 7) * .07 - .78
    + smooth(46, 130, r) * (noise(x * .021 + 5, z * .021 + 2) * 24 + 2)
}

// ---- Ổ cắm: đặt trên cọc gỗ, mặt ổ nhìn theo hướng N
export const OUT = new Vector3(5.2, ground(5.2, 13) + 1.3, 13), N = new Vector3(.742, 0, .67).normalize(), UP = new Vector3(0, 1, 0)
export const SEAT = -.03, BACK = .32 // độ sâu khi cắm hẳn, chiều dài thân phích
const onSnow = (x, z, h = .05) => new Vector3(x, ground(x, z) + h, z)
const G = [onSnow(OUT.x + N.x * 1.9, OUT.z + N.z * 1.9), onSnow(9.2, 17.6), onSnow(9, 22), onSnow(4.2, 24.4), onSnow(-1, 21), onSnow(-1.5, 15.4), onSnow(-3.9, 10.2, .3), spiral(0), spiral(.012)]
const g0dir = G[1].clone().sub(G[0]).setY(0).normalize()
// Đoạn dây từ đuôi phích xuống tuyết; lag là độ trễ khi đang bị kéo
export const cord = (plugPos, lag) => {
  const p0 = plugPos.clone().addScaledVector(N, BACK)
  const c = new CubicBezierCurve3(p0, p0.clone().addScaledVector(N, .5), G[0].clone().addScaledVector(g0dir, -.8), G[0])
  if (lag) c.v1.add(lag); return c
}
const onGround = () => {
  const c = new CatmullRomCurve3(G, false, 'centripetal'), n = 260, pts = []
  for (let i = 1; i <= n; i++) {
    const p = c.getPoint(i / n * (G.length - 2) / (G.length - 1)); const k = i / n
    p.x += (noise(i * .045, 3) - .5) * .7 * smooth(0, .1, k) * smooth(.9, .75, k); p.z += (noise(i * .045, 8) - .5) * .7 * smooth(0, .1, k) * smooth(.9, .75, k); if (k < .86) p.y = ground(p.x, p.z) + .035
    pts.push(p)
  }
  return pts
}
const raw = [...cord(OUT.clone().addScaledVector(N, SEAT)).getPoints(40), ...onGround()]
const nG = raw.length - 1
for (let i = 1; i <= 1500; i++) raw.push(spiral(i / 1500))
// Lấy mẫu lại cách đều STEP mét, kèm q: 0..1 trên mặt đất, 1..2 trên cây
const STEP = .1, P = [], Q = []; let LG = 0
{
  let acc = 0; const L = [0]
  for (let i = 1; i < raw.length; i++) L.push(acc += raw[i].distanceTo(raw[i - 1]))
  LG = L[nG]
  for (let s = 0, i = 1; s <= acc; s += STEP) {
    while (L[i] < s) i++
    const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1)
    P.push(raw[i - 1].clone().lerp(raw[i], k)); Q.push(i <= nG ? s / LG : 1 + (i - nG - 1 + k) / 1500)
  }
}
export const LEN = (P.length - 1) * STEP
export const at = (s, o = new Vector3()) => { const x = clamp(s / STEP, 0, P.length - 1.001), i = floor(x); return o.copy(P[i]).lerp(P[i + 1], x - i) }
export const qAt = s => { const x = clamp(s / STEP, 0, P.length - 1.001), i = floor(x); return lerp(Q[i], Q[i + 1], x - i) }
const sAt = q => { let a = 0, b = P.length - 1; while (b - a > 1) { const m = a + b >> 1; Q[m] < q ? a = m : b = m } return (a + clamp((q - Q[a]) / (Q[b] - Q[a] || 1))) * STEP }
export const samples = P.map((p, i) => Q[i] > 1 ? drape(Q[i] - 1, p.clone()).lerp(p, 1 - smooth(1, 1.012, Q[i])) : p), qs = Q

// ---- Khoá hình: nội suy đơn điệu, không vọt lố
const track = (...k) => {
  const n = k.length, d = [], m = []
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]))
  for (let i = 0; i < n; i++) m.push(!i ? d[0] : i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))
  return t => {
    if (t <= k[0][0]) return k[0][1]; if (t >= k[n - 1][0]) return k[n - 1][1]
    let i = 0; while (t > k[i + 1][0]) i++
    const h = k[i + 1][0] - k[i][0], x = (t - k[i][0]) / h, x2 = x * x, x3 = x2 * x
    return (2 * x3 - 3 * x2 + 1) * k[i][1] + (x3 - 2 * x2 + x) * h * m[i] + (3 * x2 - 2 * x3) * k[i + 1][1] + (x3 - x2) * h * m[i + 1]
  }
}
export const T = { ride: 4, brk: 10.7, top: 13, hush: 13.3, boom: 14.6, end: 20.2 }
const headQ = track([.2, 0], [1.1, .09], [3.9, 1], [6, 1.17], [9, 1.48], [11.2, 1.77], [T.top, 2])
export const headS = t => sAt(headQ(t))
const F = {
  fov: track([0, 38], [1.3, 88], [4, 92], [6, 98], [10.6, 94], [12.4, 74], [14.5, 44], [14.95, 86], [T.end, 45]),
  shake: track([0, .035], [.7, .012], [4, .03], [10.5, .045], [12.8, .02], [13.3, 0], [14.55, .01], [14.7, .5], [15.6, .1], [16.2, .4], [17.3, .06], [18.2, 0]),
  blur: track([0, 0], [1.2, .03], [4, .05], [10, .075], [12, .05], [13.2, 0], [14.58, 0], [14.8, .16], [15.4, .03], [16.15, .12], [16.9, 0]),
  star: track([T.top - .15, 0], [T.top + .1, .8], [13.9, 1.15], [14.4, .16], [14.58, .1], [14.68, 2.8], [15.3, 1.2], [T.end, .8]),
  lights: track([0, 1], [13.3, 1], [14.35, .2], [14.58, .14], [14.7, 1.9], [15.6, 1.15], [T.end, 1]),
  flash: track([0, 0], [.02, .75], [.22, 0], [14.58, 0], [14.68, .38], [14.95, 0], [15.95, 0], [16.15, .25], [16.6, 0]),
  head: track([0, .3], [.08, 1.1], [.5, .45], [1.6, .85], [3, 1], [12.6, 1], [T.top, 1.6], [13.3, 0]),
}
export const waveR = t => { const x = max(0, t - T.boom - .12); return 9 * x + 9.2 * x ** 2.4 }
export const waveT = r => { let a = 0, b = 8; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; waveR(T.boom + .12 + m) < r ? a = m : b = m } return T.boom + .12 + a }
export const film = t => {
  const s = headS(t), f = { t, s, q: headQ(t), wave: waveR(t) }
  for (const k in F) f[k] = F[k](t)
  f.v = t < .2 ? -1 : f.q - 1; f.waveI = smooth(0, .2, t - T.boom) * (1 - smooth(18.4, T.end, t)); return f
}
// Lúc bóng đèn thứ i (ở vị trí v) bật sáng: dùng cho âm thanh và tia lửa
export const headTime = q => { let a = 0, b = T.top; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; headQ(m) < q ? a = m : b = m } return a }

// ---- Camera
const cyl = p => ({ a: atan2(p.z, p.x), r: hypot(p.x, p.z), y: p.y })
const uncyl = (a, r, y, o = new Vector3()) => o.set(cos(a) * r, y, sin(a) * r)
const STAR = new Vector3(0, TREE.H + 1.1, 0)
const portrait = () => innerWidth / innerHeight
// Khung ổ cắm: đứng lệch bên phải mặt ổ để thấy cả lỗ cắm lẫn chấu phích
export const stagePose = () => {
  const w = new Vector3(-N.z, 0, N.x), a = .62, d = 1.75 / min(1, portrait() / 1.05) ** .8, c = OUT.clone().addScaledVector(N, .3).add(new Vector3(0, -.1, 0))
  return { pos: c.clone().addScaledVector(w, cos(a) * d).addScaledVector(N, sin(a) * d).add(new Vector3(0, .22, 0)), look: c, up: UP.clone(), fov: 38 }
}
export const homePose = () => {
  const a = portrait(), h = Math.tan(45 * PI / 360), d = max(16 / h, (a < 1 ? 11.2 : 9.7) / (h * min(1.1, a)))
  return { pos: new Vector3(0, a < 1 ? 7.5 : 5.6, d), look: new Vector3(0, a < 1 ? lerp(10, 11.4, clamp((a - .46) / .5)) : 11.6, 0), up: UP.clone(), fov: 45 }
}
const follow = t => {
  const s = headS(t), lag = lerp(2.2, 5, smooth(.8, 2.4, t)), sc = max(0, s - lag), p = at(sc)
  const T1 = at(sc + 1.4).sub(at(sc - .4)).normalize(), T2 = at(sc + 4).sub(at(sc + 2.4)).normalize()
  const tree = smooth(.9, 1.03, qAt(sc)), out = new Vector3(p.x, 0, p.z).normalize()
  const off = new Vector3(0, lerp(.62, .8, tree), 0).addScaledVector(out, 1.75 * tree)
  const turn = clamp(T1.x * T2.z - T1.z * T2.x, -.8, .8), side = new Vector3(-T1.z, 0, T1.x)
  return { pos: p.add(off), look: at(sc + lerp(5, 6.8, tree)).addScaledVector(off, lerp(.75, .12, tree)), up: UP.clone().addScaledVector(side, turn * 1.15).normalize() }
}
// Bứt khỏi đường xoắn: giữ đà quay rồi tắt dần, vọt thẳng lên trên đỉnh
const b0 = cyl(follow(T.brk).pos), b1 = cyl(follow(T.brk + .05).pos), wrap = a => a - TAU * Math.round(a / TAU)
const w0 = wrap(b1.a - b0.a) / .05, vy0 = (b1.y - b0.y) / .05, TAU0 = .85
const tower = t => {
  const x = t - T.brk, a = b0.a + w0 * TAU0 * (1 - exp(-x / TAU0)) + .1 * x, k = smooth(0, 2.7, x)
  return { a, r: lerp(b0.r, 7.4, k), y: lerp(b0.y + vy0 * x * (1 - k), 31.5, k) + .25 * max(0, x - 2.7) }
}
const mixPose = (A, B, k) => ({ pos: A.pos.clone().lerp(B.pos, k), look: A.look.clone().lerp(B.look, k), up: A.up.clone().lerp(B.up, k).normalize() })
export const cylMix = (A, B, k, o = new Vector3()) => { const p = A.a === undefined ? cyl(A) : A, q = cyl(B); return uncyl(p.a + wrap(q.a - p.a) * k, lerp(p.r, q.r, k), lerp(p.y, q.y, k), o) }
export const filmPose = t => {
  let c
  if (t < T.brk) c = t < 1.6 ? mixPose(stagePose(), follow(t), smooth(.3, 1.6, t)) : follow(t)
  else {
    const w = tower(min(t, T.boom)), k = smooth(T.brk, T.brk + 1.5, t), f = follow(min(t, T.brk + 1.5))
    c = { pos: uncyl(w.a, w.r, w.y), look: f.look.lerp(STAR, k), up: f.up.lerp(UP, k).normalize() }
    if (t > T.boom) {
      const h = homePose(), e = 1 - (1 - clamp((t - T.boom) / (T.end - T.boom))) ** 5
      c.pos = cylMix(w, h.pos, e); c.look = STAR.clone().lerp(h.look, smooth(0, .8, e))
    }
  }
  c.fov = F.fov(t) * (portrait() < 1 && t > 1 && t < 18.5 ? lerp(1, 1.12, smooth(1, 2, t) * (1 - smooth(16, 18.5, t))) : 1)
  const sh = F.shake(t); c.pos.x += sin(t * 41) * sh * .5; c.pos.y += sin(t * 53 + 1) * sh * .5; c.look.x += sin(t * 37 + 2) * sh; c.look.y += sin(t * 47 + 3) * sh
  return c
}
