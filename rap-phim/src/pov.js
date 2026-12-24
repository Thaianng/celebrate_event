import { san, GHE_X, GHE_Z } from './room.js'
// Thân người: đường đi, nhịp bước, ánh nhìn, ngồi xuống. Tính sẵn 120 mẫu mỗi giây nên khung nào cũng lặp lại y hệt.
const { sin, cos, PI, max, min, abs, exp, floor, hypot, atan2 } = Math, R = 120
export const MOC = { cua: 3.2, vao: 5.5, hang: 14.3, ghe: 18.6, ngoi: 19.5, cham: 20.72, tatDen: 25.6, mo: 31.2, may: 39.2, phim: 40.6, het: 52 }
const S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }, S5 = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10) }
const hs = n => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s) }, vn = (x, k) => { const i = floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); return (hs(i + k * 57) * (1 - u) + hs(i + 1 + k * 57) * u) * 2 - 1 }
const GX = GHE_X(5), GZ = GHE_Z(5), DZ = GZ - .47
const P = [[3.7, 13.1], [3.68, 11.6], [3.71, 10.1], [3.7, 8.6], [3.78, 7], [3.86, 4.8], [3.83, 2.6], [3.72, 1.15], [3.32, .5], [2.6, DZ], [1.6, DZ + .01], [GX, DZ]]
const duong = (() => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(P.length - 1, i + 2)]; for (let k = 0; k < 40; k++) { const t = k / 40, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]) } } o.push(P.at(-1)); let s = 0; return o.map((p, i) => { if (i) s += hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]); return [...p, s] }) })()
const tai = s => { let a = 0, b = duong.length - 1; while (b - a > 1) { const m = a + b >> 1; duong[m][2] <= s ? a = m : b = m } const p = duong[a], q = duong[b], k = min(1, max(0, (s - p[2]) / (q[2] - p[2] + 1e-9))); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] }
const sTai = (i) => duong[min(duong.length - 1, i * 40)][2], TONG = duong.at(-1)[2]
// tốc độ mong muốn theo giây: [t, m/s]
const V = [[0, 0], [.4, 0], [1, 1.2], [2.6, 1.2], [3.3, .22], [4.0, .16], [4.6, .72], [5.4, .95], [6.4, .7], [7.2, .74], [8.0, 1.12], [12.2, 1.14], [13.1, .88], [14.2, .62], [15.0, .72], [17.3, .68], [18.3, .25], [18.9, 0], [99, 0]]
// nhìn vào đâu: [t, x, y, z, độ nhanh]
const N = [[0, 3.7, 2.5, 8.8, 4], [1.6, 3.95, 2.2, 9.1, 5], [2.9, 3.86, 2.12, 9.1, 7], [4.1, 3.5, 2.4, 4, 4], [5.2, 1.2, 2.9, -7.4, 3.2], [6.6, -.6, 5.6, 1.5, 2.3], [8.0, .4, 2.3, -7.5, 3], [9.5, 4.8, 2.9, 4.1, 3.6], [10.5, 3.2, 1.35, -1.5, 4], [11.7, 1.4, 1.3, .3, 3.8], [12.7, 1.5, 1.0, .1, 4], [14.0, -.5, 1.2, -.1, 4], [15.2, .2, 2.2, -7.5, 3.4], [16.4, -.7, 1.15, -1.3, 4], [17.4, .7, 1.25, -1.2, 4], [18.0, GX + .7, 1.2, DZ + .1, 4.5], [18.5, GX + .42, 1.0, DZ + .34, 5], [19.4, GX + .1, 1.5, -7.5, 4.2], [20.0, GX, .8, -3.4, 5], [20.95, GX, 1.9, -7.5, 4], [22.1, -2.7, 1.5, -3.2, 3], [23.3, 3.6, 2.3, -4.2, 2.6], [24.5, .1, 5.3, -2.9, 2.4], [26.9, 4.8, 2.7, -2.6, 2.4], [28.6, 0, 2.3, -7.6, 2.2], [31.8, .1, 2.6, -7.6, 2], [34.6, -.5, 2.6, -7.8, 1.6], [36.6, .2, 2.8, -8.6, 1.8], [39.55, .5, 4.7, -1.2, 4], [40.9, 0, 2.85, -8.75, 3], [99, 0, 2.85, -8.75, 3]]
// co giãn tốc độ sau khi qua cửa để bước cuối luôn dừng đúng trước ghế
{ let a = 0, b = 0, k = 0; for (let t = 0; t < 19; t += .005) { while (V[k + 1][0] <= t) k++; const v = (V[k][1] + (V[k + 1][1] - V[k][1]) * S(V[k][0], V[k + 1][0], t)) * .005; t < 4 ? a += v : b += v } const f = (TONG - a + .12) / b; for (const q of V) if (q[0] >= 4.6) q[1] *= f }
export function dungNguoi(DUR = MOC.het) {
  const n = DUR * R + 1 | 0, F = Array.from({ length: 9 }, () => new Float32Array(n)), buoc = [] // x y z yaw pitch roll cuaT cuaP ghe
  let s = 0, v = 0, ph = 0, yaw = 0, pit = 0, vy = 0, vp = 0, a = [0, 0], va = [0, 0], g = 1.3963, vg = 0, lastStep = 0, imp = 0, vimp = 0, ld = [0, 0]
  for (let i = 0; i < n; i++) {
    const t = i / R, d = 1 / R; let k = 0; while (V[k + 1][0] <= t) k++; const vt = V[k][1] + (V[k + 1][1] - V[k][1]) * S(V[k][0], V[k + 1][0], t)
    v += (vt - v) * (1 - exp(-d * 7)); const ngang = s > sTai(8) + .3, sai = ngang ? .43 : .68, con = TONG - s; const vv = min(v, max(0, con * 3)); s = min(TONG, s + vv * d * (1 + .1 * sin(ph * 2 * PI + .6) * min(1, v))); ph += vv * d / sai
    if (floor(ph) > lastStep && vv > .08) { lastStep = floor(ph); buoc.push([t, min(1, .35 + vv * .6), ngang ? 1 : 0]); vimp -= (ngang ? .12 : .2) * min(1, vv) }
    vimp += (-imp * 900 - vimp * 26) * d; imp += vimp * d
    let [x, z] = tai(s); const am = min(1, vv / 1.1), e = 2 * PI * ph, eye = 1.62
    const fx = tai(min(TONG, s + .05)), bx = tai(max(0, s - .05)), hd = atan2(fx[0] - bx[0], fx[1] - bx[1]) // hướng đi
    const lac = sin(e / 2) * .024 * am * (ngang ? 1.2 : 1) * (.85 + .3 * vn(ph, 3)); x += cos(hd) * lac; z -= sin(hd) * lac
    let y = san(z) + eye + (-cos(e) * .021 - .006 * cos(2 * e + .5)) * am * (.9 + .25 * vn(ph * .7, 5)) + imp * .55
    // ngồi: gập người ra trước, hạ xuống có ghìm, chạm đệm lún rồi nảy, ngả lưng, thở ra
    const t0 = MOC.ngoi, tc = MOC.cham, ha = S5(t0 + .28, tc, t) * .80 + S(tc - .16, tc + .04, t) * .20, q = t - tc
    let dz = -.15 * S(t0, t0 + .5, t) + .15 * S(t0 + .7, tc + .3, t) + .3 * S5(t0 + .4, tc + .06, t) + .20 * S5(tc + .32, tc + 1.6, t), dy = -.43 * ha - .035 * S(t0, t0 + .45, t)
    if (q > 0) { dy += -.05 * (1 - exp(-q * 9)) + -.062 * exp(-q * 4.2) * sin(q * 13.5) + .018 * S(.5, 1.6, q) - .012 * S(1.7, 2.9, q); dz += .012 * exp(-q * 5) * sin(q * 11) }
    y += dy; z += dz
    const tho = t < 24 ? .0045 : .003; y += tho * sin(2 * PI * t * .27) * (1 - .6 * am); z += .002 * sin(2 * PI * t * .27 + .8)
    // mắt: nhắm đích rồi đuổi theo như lò xo tắt dần, đầu bù ngược phần nhấp nhô
    let j = 0; while (N[j + 1][0] <= t) j++; const T_ = N[j], bu = .45, X = x - cos(hd) * lac * (1 - bu), Y = san(z) + eye + dy + (y - san(z) - eye - dy) * bu
    const ty = atan2(-(T_[1] - X), -(T_[3] - z)), tp = atan2(T_[2] - Y, hypot(T_[1] - X, T_[3] - z)) - .2 * S(t0, t0 + .4, t) * (1 - S(t0 + .7, tc + .2, t)), w = T_[4]
    if (!i) { yaw = ty; pit = tp } let ey = ty - yaw; ey = atan2(sin(ey), cos(ey)); const lim = 26 * w; vy += (max(-lim, min(lim, ey * w * w * 1.35)) - vy * 2 * w * 1.05) * d; vp += (max(-lim, min(lim, (tp - pit) * w * w * 1.35)) - vp * 2 * w * 1.05) * d; vy = max(-2.7, min(2.7, vy)); yaw += vy * d; pit += vp * d
    const ng = t > tc + 1.5 ? .4 : 1, ry = (vn(t * .55, 1) * .007 + vn(t * 1.7, 2) * .0028 + vn(t * 5.3, 9) * .0007) * ng, rp = (vn(t * .6, 11) * .006 + vn(t * 1.9, 12) * .0026 + vn(t * 6.1, 19) * .0007) * ng
    // cửa: tay đẩy, rồi tự khép và lắc nhẹ
    for (const c of [0, 1]) { const mo = c ? S(MOC.cua + .1, MOC.cua + 1.5, t) * 1.62 : S(MOC.cua + .35, MOC.cua + 1.75, t) * 1.5, tha = t > MOC.vao + 1.75 + c * .15, f = tha ? -a[c] * 7 - va[c] * 1.7 : (mo - a[c]) * 90 - va[c] * 19; va[c] += f * d; a[c] += va[c] * d }
    const gt = t < MOC.ghe ? 1.3963 : 1.3963 * (1 - S(MOC.ghe, MOC.ghe + .55, t)) - (q > 0 ? .03 : 0); vg += ((gt - g) * 400 - vg * 26) * d; g += vg * d
    const tay = S(MOC.cua - .1, MOC.cua + .5, t) * (1 - S(MOC.cua + 1, MOC.cua + 1.7, t)); z -= .1 * tay; y -= .025 * tay
    const L = [x, y, z, yaw + ry - sin(e / 2) * .006 * am, pit + rp + imp * .35 + cos(e + .7) * .0035 * am - (q > 0 ? .03 * exp(-q * 5) * sin(q * 12) : 0), sin(e / 2 + .4) * .0085 * am + vn(t * .5, 21) * .005 * ng - vy * .012 + .012 * S(tc + .4, tc + 1.8, t) * (1 - S(tc + 3, tc + 6, t)) + (q > 0 ? .012 * exp(-q * 5) * sin(q * 10) : 0), a[0], a[1], g]; for (let c = 0; c < 9; c++) F[c][i] = L[c]
  }
  const lay = t => { const x = min(n - 1.001, max(0, t * R)), i = floor(x), k = x - i; return F.map(f => f[i] * (1 - k) + f[i + 1] * k) }
  return { lay, buoc }
}
// đường chỉnh đèn và mắt thích nghi theo giây
const D = (K, t) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++; return K[i][1] + (K[i + 1][1] - K[i][1]) * S(K[i][0], K[i + 1][0], t) }
export const denNha = t => D([[MOC.tatDen, 1], [MOC.tatDen + 1.8, .52], [MOC.tatDen + 2.7, .47], [MOC.tatDen + 5.2, .0], [99, 0]], t)
export const denMan = t => D([[0, .5], [MOC.tatDen, .5], [MOC.tatDen + 3.4, 1.0], [MOC.mo + 4, 1], [MOC.may - .6, .32], [MOC.may + 1.1, 0], [99, 0]], t)
export const phoi = t => D([[0, 1.9], [MOC.cua + .4, 1.9], [MOC.cua + 1.5, 2.1], [MOC.vao + 1.6, 1.25], [MOC.tatDen, 1.25], [MOC.tatDen + 5, 1.5], [MOC.mo + 3, 1.75], [MOC.may, 2.0], [MOC.phim + 3, 1.5], [99, 1.5]], t)
export const NHAY = [MOC.cua + 1.62, 13.35, MOC.cham + .5, MOC.tatDen + 2.2, 35.9] // chớp mắt
export const chop = t => { let m = 0; for (const b of NHAY) m = max(m, S(b, b + .07, t) * (1 - S(b + .09, b + .27, t))); return m }
