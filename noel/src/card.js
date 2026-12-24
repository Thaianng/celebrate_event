// Thiệp: dữ liệu, nén vào link, vẽ lên canvas. Hệ toạ độ thiệp là 480 x 320.
export const CW = 480, CH = 320, MAX_CARDS = 20, MAX_TEXT = 140, MAX_NAME = 24, MAX_INK = 620
export const INKS = ['#14324a', '#b3151a', '#fff7ea', '#e9b659']
export const STOCKS = [
  { name: 'Tuyết', paper: '#fbf7ee', ink: 0 }, { name: 'Đỏ', paper: '#a5181b', dark: 1, ink: 2 },
  { name: 'Thông', paper: '#12453d', dark: 1, ink: 2 }, { name: 'Hồng đào', paper: '#f3c4b2', ink: 1 },
]
const HAND = '"Mynerve", "Segoe Print", cursive', { sin, cos, PI, min, max, hypot, abs, round } = Math
export const hexId = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('')
export const newTree = () => ({ id: hexId(4), cards: [] })
export const newCard = () => ({ id: hexId(3), rev: 0, stock: 0, ink: 0, name: '', text: '', strokes: [] })
export const inkCount = c => c.strokes.reduce((n, s) => n + s.pts.length / 2, 0)

// ---- Nén: nhị phân (delta + zigzag varint) -> deflate -> base64url
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer())
const hex = s => s.match(/../g).map(x => parseInt(x, 16))
export const encode = async tree => {
  const o = [1, ...hex(tree.id), tree.cards.length], vi = n => { while (n > 127) { o.push(n & 127 | 128); n >>>= 7 } o.push(n) }, zz = n => vi(n < 0 ? -2 * n - 1 : 2 * n), str = s => { const b = new TextEncoder().encode(s); vi(b.length); o.push(...b) }
  for (const c of tree.cards) {
    o.push(...hex(c.id), c.rev & 255, c.stock | c.ink << 4); str(c.name); str(c.text); vi(c.strokes.length)
    for (const s of c.strokes) { o.push(s.ink); vi(s.pts.length / 2); let x = 0, y = 0; for (let i = 0; i < s.pts.length; i += 2) { zz(s.pts[i] - x); zz(s.pts[i + 1] - y); x = s.pts[i]; y = s.pts[i + 1] } }
  }
  const z = await pipe(new Uint8Array(o), new CompressionStream('deflate-raw'))
  let b = ''; for (const x of z) b += String.fromCharCode(x); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
// Link do người khác gửi tới nên mọi con số đều bị kẹp trong giới hạn
export const decode = async s => {
  const b = await pipe(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')); let p = 0
  const u8 = () => { if (p >= b.length) throw Error('link cụt'); return b[p++] }, vi = () => { let n = 0, k = 0, x; do { x = u8(); n |= (x & 127) << k; k += 7 } while (x > 127 && k < 28); return n }, zz = () => { const n = vi(); return n & 1 ? -(n + 1) / 2 : n / 2 }
  const hx = n => Array.from({ length: n }, () => u8().toString(16).padStart(2, '0')).join(''), str = m => { const n = vi(); if (p + n > b.length) throw Error('link cụt'); const t = new TextDecoder().decode(b.subarray(p, p += n)); return [...t].slice(0, m).join('') }
  if (u8() !== 1) throw Error('phiên bản lạ')
  const t = { id: hx(4), cards: [] }, n = min(MAX_CARDS, u8())
  for (let i = 0; i < n; i++) {
    const c = { id: hx(3), rev: u8() }, k = u8(); c.stock = (k & 15) % STOCKS.length; c.ink = (k >> 4) % INKS.length; c.name = str(MAX_NAME); c.text = str(MAX_TEXT); c.strokes = []
    const m = vi(); for (let j = 0; j < m; j++) { const ink = u8() % INKS.length, q = vi(), pts = []; let x = 0, y = 0; for (let l = 0; l < q; l++) { x += zz(); y += zz(); if (l < MAX_INK) pts.push(min(CW, max(0, x)), min(CH, max(0, y))) } c.strokes.push({ ink, pts }) }
    t.cards.push(c)
  }
  return t
}
// Gộp hai bản của cùng một cây: giữ mọi thiệp, trùng thì lấy bản sửa sau
export const merge = (a, b) => { const m = new Map(a.cards.map(c => [c.id, c])); for (const c of b.cards) { const o = m.get(c.id); if (!o || c.rev > o.rev) m.set(c.id, c) } return { id: a.id, cards: [...m.values()].slice(0, MAX_CARDS) } }

// Rút gọn nét (Ramer–Douglas–Peucker) để link ngắn mà nét vẫn giống
export const simplify = (p, eps = .75) => {
  const n = p.length / 2, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1
  const go = (a, b) => { const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, L = hypot(dx, dy); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const ex = p[2 * i] - ax, ey = p[2 * i + 1] - ay, d = L < .01 ? hypot(ex, ey) : abs(ex * dy - ey * dx) / L; if (d > m) { m = d; k = i } } if (m > eps) { keep[k] = 1; go(a, k); go(k, b) } }
  if (n > 2) go(0, n - 1); const o = []; for (let i = 0; i < n; i++) if (keep[i]) { const x = round(p[2 * i]), y = round(p[2 * i + 1]); if (o.at(-2) !== x || o.at(-1) !== y) o.push(x, y) } return o
}

// ---- Vẽ. Giấy là vân cotton quét thật; linh sam, sáp, khuy đồng và lá vàng là ảnh kết xuất dò tia, cùng một hướng đèn (trên trái)
const ART = import.meta.glob('./card/*.webp', { eager: true, import: 'default', query: '?url' })
export const art = {}
export const loadArt = () => Promise.all(Object.entries(ART).map(async ([k, u]) => { const i = new Image(); i.src = u; await i.decode(); art[k.match(/(\w+)\.webp/)[1]] = i }))
const canvas = (w, h) => { const v = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = v.getContext('2d'); return [v, c] }
const under = (c, op, f) => { c.save(); c.globalCompositeOperation = op; f(); c.restore() }
const star = (c, r, q = .42) => { for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, k = i % 2 ? r * q : r; c[i ? 'lineTo' : 'moveTo'](cos(a) * k, sin(a) * k) } c.closePath() }
const frame = (c, d, w) => { c.lineWidth = w; const x0 = d, y0 = d + 9, x1 = CW - d, y1 = CH - d, r = 9; c.beginPath(); for (const [x, y, a] of [[x0, y0, 0], [x1, y0, 1], [x1, y1, 2], [x0, y1, 3]]) c.arc(x, y, r, PI / 2 * (a + 1), PI / 2 * a, true); c.closePath(); c.stroke() }
// Hình ép kim: chỉ vẽ mặt nạ, màu lấy từ ảnh lá vàng
const STAMP = {
  1: c => { // đèn ông sao, mỗi cánh nửa đặc nửa rỗng như dập nổi
    frame(c, 17, 1.6); frame(c, 21.5, .7); c.save(); c.translate(410, 247); c.scale(.82, .82); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 41, 0, 7); c.stroke(); c.lineWidth = .8; c.beginPath(); c.arc(0, 0, 44.5, 0, 7); c.stroke(); c.lineWidth = 1.5; c.beginPath(); star(c, 39); c.stroke()
    for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * PI * .4, b = a + PI / 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(a) * 37, sin(a) * 37); c.lineTo(cos(b) * 15.6, sin(b) * 15.6); c.fill() }
    for (const x of [-7, 0, 7]) { c.lineWidth = 1.1; c.beginPath(); c.moveTo(x * .4, 44); c.lineTo(x, x ? 53 : 56); c.stroke() } c.restore()
  },
  2: c => { // xóm nhỏ dưới tuyết
    frame(c, 17, 1.6); frame(c, 21.5, .7); c.lineWidth = 1.5; c.lineJoin = 'round'
    for (const [x, y, w, h, t] of [[322, 266, 30, 22, 0], [358, 258, 38, 30, 0], [404, 262, 26, 26, 1], [432, 268, 22, 20, 0]]) {
      c.strokeRect(x, y, w, h); c.beginPath(); c.moveTo(x - 4, y + 1); c.lineTo(x + w / 2, y - w * (t ? 1.7 : .52)); c.lineTo(x + w + 4, y + 1); c.closePath(); c.fill(); for (const k of t ? [.5] : [.28, .72]) c.fillRect(x + w * k - 2.6, y + h * .34, 5.2, h * .34); if (t) { c.beginPath(); c.moveTo(x + w / 2, y - w * 1.7 - 9); c.lineTo(x + w / 2, y - w * 1.7); c.moveTo(x + w / 2 - 3, y - w * 1.7 - 6); c.lineTo(x + w / 2 + 3, y - w * 1.7 - 6); c.stroke() }
    }
    for (const [x, y, h] of [[306, 288, 34], [396, 288, 24], [350, 288, 20]]) { c.beginPath(); for (let i = 0; i < 3; i++) { const q = y - h * (.12 + i * .26), w = h * (.27 - i * .06); c.moveTo(x - w, q); c.lineTo(x, q - h * .42); c.lineTo(x + w, q) } c.fill() }
    c.lineWidth = 1.2; c.beginPath(); c.moveTo(290, 288.500); c.lineTo(462, 288.500); c.stroke(); for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(296 + (i * 61.7) % 162, 176 + (i * 37.3) % 62, .8 + i % 3 * .45, 0, 7); c.fill() }
  },
}
const emboss = (c, k, draw, foil) => {
  const [v, m] = canvas(CW * k, CH * k); m.scale(k, k); const mask = col => { m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, v.width, v.height); m.restore(); m.fillStyle = m.strokeStyle = col; draw(m); return v }
  c.drawImage(mask('#00000066'), -.7, -.7, CW, CH); c.drawImage(mask(foil ? '#ffffff55' : '#ffffffb0'), .7, .7, CW, CH)
  mask(foil ? '#000' : '#0000000d'); if (foil) under(m, 'source-in', () => m.drawImage(art.foil, 0, 0, CW, CH)); c.drawImage(v, 0, 0, CW, CH)
}
const cache = {}, memo = (key, f) => cache[key] ??= f()
const base = (i, k) => memo('b' + i + '@' + k, () => {
  const [v, c] = canvas(CW * k, CH * k), s = STOCKS[i]; c.scale(k, k); const P = () => c.drawImage(art.paper, 0, 0, CW, CH); P()
  under(c, 'multiply', () => { c.fillStyle = s.paper; c.fillRect(0, 0, CW, CH) }); if (s.dark) under(c, 'soft-light', () => { c.globalAlpha = .3; P() }); under(c, 'destination-in', P)
  STAMP[i] ? emboss(c, k, STAMP[i], true) : emboss(c, k, m => frame(m, 17, 1.8)); for (const x of [67, 413]) c.drawImage(art.eye, x - 15, 0, 30, 30); return v
})
// Vân giấy hằn lên mực: chỗ trũng đọng mực đậm, chỗ gồ mực mỏng
const tooth = k => memo('t@' + k, () => {
  const [v, c] = canvas(CW * k, CH * k); c.drawImage(art.paper, 0, 0, v.width, v.height); const d = c.getImageData(0, 0, v.width, v.height), a = d.data; for (let i = 0, w = v.width; i < a.length; i += 4) { const x = i / 4 % w / k, y = (i / 4 / w | 0) / k, g = (a[i] / 255 - .93) * 5 + .16 * sin(x * .05 + 2 * sin(y * .031)) * cos(y * .043 + 1.7 * sin(x * .027)); a[i] = a[i + 1] = a[i + 2] = g > 0 ? 255 : 0; a[i + 3] = min(150, abs(g) * (g > 0 ? 210 : 300)) } c.putImageData(d, 0, 0); return v
})
const BOX = { x: 34, y: 50, w: 412, h: 182 }, LONG = { ...BOX, y: 41, h: 213 }, EASY = 15, sets = new Map() // thư dài thì khung chữ nới ra sát mép và chữ ký nhỏ lại
// Cỡ chữ tự co giãn: lấy cỡ lớn nhất còn vừa thiệp. Dòng nào chạm tới góc có trang trí thì xuống hàng sớm hơn để chữ không đè lên
export const layout = (c, text) => {
  if (sets.has(text)) return sets.get(text)
  const wrap = (B, size, lh, y0) => {
    c.font = `${size}px ${HAND}`; const lines = [], W = () => y0 + (lines.length + 1) * lh > 193 ? 262 : B.w, wide = t => c.measureText(t.trimEnd()).width; let k = 0, ok = true
    for (const para of text.split('\n')) { let l = '', st = k; const push = () => { ok &&= wide(l) <= W(); lines.push([l, st]) }; for (const w of para.split(/(?<= )/).flatMap(w => wide(w) > 262 ? [...w] : [w])) { if (l && wide(l + w) > W()) { push(); st += l.length; l = '' } l += w } push(); k += para.length + 1 }
    return { size, lh, lines, y: y0, ok: ok && y0 - B.y + lines.length * lh <= B.h }
  }
  const fit = (B, from, to) => { for (let size = from; size >= to; size -= size > 24 ? 2 : 1) { const lh = size * 1.24, a = wrap(B, size, lh, B.y), b = wrap(B, size, lh, B.y + max(0, (B.h - a.lines.length * lh) * .36)); if (b.ok) return b; if (a.ok) return a } }
  // Quá nhiều lần xuống hàng thì nối các dòng lại, cùng lắm mới dùng chữ rất nhỏ
  const L = fit(BOX, 46, 24) ?? fit(LONG, 24, EASY) ?? (text.includes('\n') ? layout(c, text.replace(/\n/g, ' ')) : fit(LONG, EASY - 1, 8) ?? wrap(LONG, 8, 10, LONG.y))
  if (sets.size > 80) sets.clear(); sets.set(text, L); return L
}
// Vị trí đầu bút khi đã viết n ký tự
export const caret = (c, text, n) => { const L = layout(c, text); let i = L.lines.findIndex(([l, s]) => n <= s + l.length); if (i < 0) i = L.lines.length - 1; const [l, s] = L.lines[i]; c.font = `${L.size}px ${HAND}`; return { x: BOX.x + c.measureText(l.slice(0, n - s)).width, y: L.y + (i + .82) * L.lh, size: L.size } }
// Ngòi bút dẹt: độ đậm phụ thuộc hướng nét, nên ai mở link cũng thấy y hệt. Hai lượt: viền mực đọng đậm, lòng nét nhạt hơn
const EDGE = ['#0b2135', '#7d0b10', '#e2d6c0', '#7a5218']
const stroke = (c, s, n, pass) => {
  const p = s.pts, m = min(n, p.length / 2), thin = pass ? 1.05 : 0; if (!m) return; c.strokeStyle = c.fillStyle = pass ? tone(c, s.ink) : EDGE[s.ink]; c.lineCap = c.lineJoin = 'round'
  if (m === 1) { c.beginPath(); c.arc(p[0], p[1], 2.2 - thin * .5, 0, 7); c.fill(); return }
  const mid = i => [(p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2]; let a = [p[0], p[1]], w0 = 3.300 // chạm giấy: mực tụ lại
  for (let i = 1; i < m; i++) {
    const b = i < m - 1 ? mid(i) : [p[2 * i], p[2 * i + 1]], q = [p[2 * i], p[2 * i + 1]], w1 = 1.9 + 2.1 * abs(sin(Math.atan2(b[1] - a[1], b[0] - a[0]) + .7)); let px = a[0], py = a[1]
    for (let k = 1; k <= 4; k++) { const t = k / 4, u = 1 - t, x = u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * q[1] + t * t * b[1]; c.lineWidth = max(.5, w0 + (w1 - w0) * t - thin); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y }
    a = b; w0 = w1
  }
}
const tone = (c, i) => i === 3 && art.foil ? memo('gold', () => c.createPattern(art.foil, 'repeat')) : INKS[i]
const say = (c, t, x, y, ink, size) => { c.fillStyle = EDGE[ink]; c.fillText(t, x, y); c.strokeStyle = EDGE[ink]; c.lineWidth = size * .014; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = tone(c, ink); c.globalAlpha = .8; c.fillText(t, x, y); c.globalAlpha = 1 }
// done: 0..1 phần chữ đã viết, dùng để phát lại từng nét
export const drawCard = (c, card, k, done = 1) => {
  const s = STOCKS[card.stock], [v, m] = memo('ink@' + k, () => canvas(CW * k, CH * k)); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, v.width, v.height); m.setTransform(k, 0, 0, k, 0, 0); m.textBaseline = 'alphabetic'
  const nT = [...card.text].length, nI = inkCount(card), nN = [...card.name].length, tot = nT * 3 + nI + nN * 3 || 1; let left = done >= 1 ? Infinity : done * tot
  if (nT) { const L = layout(m, card.text); m.font = `${L.size}px ${HAND}`; let n = left / 3; L.lines.forEach(([l], i) => { if (n > 0) say(m, l.slice(0, Math.ceil(n)), BOX.x, L.y + (i + .82) * L.lh, card.ink, L.size); n -= l.length }); left -= nT * 3 }
  for (const pass of [0, 1]) { let q = left; for (const s of card.strokes) { if (q <= 0) break; stroke(m, s, Math.ceil(q), pass); q -= s.pts.length / 2 } } left -= nI
  if (nN && left > 0) { m.font = `25px ${HAND}`; const z = min(nT && layout(m, card.text).size < 24 ? 20 : 25, 25 * 236 / m.measureText(card.name).width);  m.font = `${z}px ${HAND}`; say(m, [...card.name].slice(0, left === Infinity ? 99 : Math.ceil(left / 3)).join(''), BOX.x, 287, card.ink, z) }
  under(m, 'source-atop', () => { m.globalAlpha = s.dark ? .42 : .9; m.drawImage(tooth(k), 0, 0, CW, CH) })
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.width, v.height); c.drawImage(base(card.stock, k), 0, 0); c.setTransform(k, 0, 0, k, 0, 0)
  under(c, 'source-atop', () => { c.globalAlpha = .95; c.drawImage(v, 0, 0, CW, CH) })
  // vật thật nằm trên mặt giấy, che lên nét mực
  under(c, 'source-atop', () => card.stock === 0 ? c.drawImage(art.sprig, 280, 180, 200, 140) : card.stock === 3 && c.drawImage(art.seal, 330, 175, 150, 150))
}
