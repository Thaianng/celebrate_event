// Máy chủ của cây thông chung: phát trang và giữ các tấm thiệp trong data/cay.json. Không cần cài thư viện nào.
//   node server/server.mjs            chạy máy chủ (PORT, mặc định 4400)
//   node server/server.mjs ds         liệt kê thiệp đang treo
//   node server/server.mjs xoa <mã>   gỡ một tấm; trang đang mở tự cập nhật
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
const CAP = 40 // số chỗ treo trên cây, khớp SLOTS trong src/main.js
const CW = 480, CH = 320, MAX_TEXT = 500, MAX_NAME = 24, MAX_INK = 1500, BODY = 32768, WRITES = 60, HOUR = 36e5 // khớp maxText, maxInk trong src/main.js
const root = new URL('..', import.meta.url), dir = process.env.DATA ? new URL(process.env.DATA.replace(/\/?$/, '/'), 'file:///') : new URL('data/', root), file = new URL('cay.json', dir)

// ---- Kho thiệp: đọc lại khi file bị sửa từ ngoài, ghi qua file tạm để không bao giờ hỏng giữa chừng
let db = { v: 1, cards: [] }, seen = 0
const load = () => { if (!existsSync(file)) return; const m = statSync(file).mtimeMs; if (m !== seen) { db = JSON.parse(readFileSync(file, 'utf8')); seen = m } }
const save = () => { db.v++; const tmp = new URL('cay.json.tmp', dir); writeFileSync(tmp, JSON.stringify(db)); renameSync(tmp, file); seen = statSync(file).mtimeMs }
mkdirSync(dir, { recursive: true }); load()

const [, , cmd, arg] = process.argv
if (cmd === 'ds') { for (const c of db.cards) console.log(c.id, new Date(c.at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }), JSON.stringify(c.name || '(không ký tên)'), c.text ? JSON.stringify(c.text) : `(viết tay, ${c.strokes.length} nét)`); console.log(`${db.cards.length} trên ${CAP} tấm`); process.exit() }
if (cmd === 'xoa') { const n = db.cards.length; db.cards = db.cards.filter(c => c.id !== arg); if (db.cards.length < n) save(); console.log(db.cards.length < n ? 'Đã gỡ ' + arg : 'Không có tấm nào mang mã ' + arg); process.exit() }

// ---- Kiểm tra thiệp gửi lên: chỉ giữ đúng các trường cần, mọi con số bị kẹp trong giới hạn
const int = (x, a, b) => Number.isFinite(x) ? Math.min(b, Math.max(a, Math.round(x))) : a
const str = (s, m) => [...String(s ?? '').normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')].slice(0, m).join('').trim()
const clean = c => {
  let ink = MAX_INK; const strokes = []
  for (const s of Array.isArray(c?.strokes) ? c.strokes : []) {
    if (ink <= 0 || !Array.isArray(s?.pts)) break
    const n = Math.min(ink, s.pts.length >> 1); if (n < 1) continue; ink -= n
    strokes.push({ ink: int(s.ink, 0, 3), pts: s.pts.slice(0, n * 2).map((p, i) => int(p, 0, i & 1 ? CH : CW)) })
  }
  return { stock: int(c?.stock, 0, 3), ink: int(c?.ink, 0, 3), name: str(c?.name, MAX_NAME), text: str(c?.text, MAX_TEXT), strokes }
}
const view = () => ({ v: db.v, cards: db.cards.map(({ key, at, ...c }) => c) }) // khoá của người viết không rời máy chủ

// ---- Trang: nén sẵn một lần, gắn cờ "cây chung" và địa chỉ thật cho ảnh xem trước trong ứng dụng chat
const page = readFileSync(new URL('dist/index.html', root), 'utf8'), pic = readFileSync(new URL('server/anh.jpg', root)), tag = createHash('sha1').update(page + CAP).digest('hex').slice(0, 12), built = new Map()
const pageFor = host => {
  if (!built.has(host)) {
    const o = `https://${host}/`, h = Buffer.from(page.replace('<html lang="vi">', `<html lang="vi" data-chung="${CAP}">`).replace('</title>', `</title>\n<meta property="og:type" content="website"><meta property="og:url" content="${o}"><meta property="og:image" content="${o}anh.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`))
    if (built.size > 3) built.clear(); built.set(host, { br: brotliCompressSync(h, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }), gzip: gzipSync(h), raw: h })
  }
  return built.get(host)
}

const hits = new Map(), busy = ip => { const n = Date.now(), h = hits.get(ip); if (!h || h.end < n) { if (hits.size > 5000) hits.clear(); hits.set(ip, { n: 1, end: n + HOUR }); return false } return ++h.n > WRITES }
const send = (res, code, body, head = {}) => { res.writeHead(code, { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'cache-control': 'no-store', ...head }); res.end(body) }
const json = (res, code, o) => send(res, code, JSON.stringify(o), { 'content-type': 'application/json; charset=utf-8' })
const read = req => new Promise((ok, no) => { let n = 0; const a = []; req.on('data', d => { if ((n += d.length) > BODY) { no(413); req.destroy() } else a.push(d) }); req.on('end', () => ok(Buffer.concat(a).toString('utf8'))); req.on('error', no) })

const post = async (req, res) => {
  if (!/^application\/json/.test(req.headers['content-type'] ?? '')) return json(res, 415, { loi: 'Sai kiểu dữ liệu.' })
  if (busy(req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress)) return json(res, 429, { loi: 'Bạn treo hơi nhanh, chờ một lát rồi thử lại nhé.' })
  let b; try { b = JSON.parse(await read(req)) } catch { return res.destroyed || json(res, 400, { loi: 'Thiệp gửi lên bị hỏng, thử lại nhé.' }) }
  if (!/^[0-9a-f]{32}$/.test(b?.key ?? '')) return json(res, 400, { loi: 'Thiếu khoá của người viết.' })
  const c = clean(b.card), key = createHash('sha256').update(b.key).digest('hex'); if (!c.text && !c.strokes.length) return json(res, 400, { loi: 'Thiệp còn trống.' })
  load(); let o = db.cards.find(x => x.key === key) // mỗi người một tấm: viết lại thì sửa tấm cũ
  if (o) Object.assign(o, c, { rev: o.rev + 1 })
  else {
    if (db.cards.length >= CAP) return json(res, 409, { loi: `Cây đã kín ${CAP} tấm thiệp.` })
    const used = new Set(db.cards.map(x => x.slot)); let slot = 0; while (used.has(slot)) slot++
    db.cards.push(o = { id: randomBytes(4).toString('hex'), slot, rev: 0, at: Date.now(), key, ...c })
  }
  save(); console.log(new Date().toISOString(), 'thiệp', o.id, 'lần', o.rev, `(${db.cards.length}/${CAP})`); json(res, 200, { id: o.id, ...view() })
}

const app = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'), get = req.method === 'GET' || req.method === 'HEAD'
    const host = /^[\w.-]{1,120}(:\d+)?$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost'
    if (get && u.pathname === '/' && req.headers['x-forwarded-proto'] === 'http') return send(res, 301, null, { location: `https://${host}/${u.search}` }) // http và https là hai kho nhớ khác nhau trong trình duyệt
    if (u.pathname === '/thiep') { if (req.method === 'POST') return await post(req, res); if (!get) return send(res, 405); load(); return +u.searchParams.get('v') === db.v ? send(res, 204) : json(res, 200, view()) }
    if (!get) return send(res, 405)
    if (u.pathname === '/anh.jpg') return send(res, 200, pic, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' })
    if (u.pathname !== '/') return send(res, 404, 'Không có trang này.', { 'content-type': 'text/plain; charset=utf-8' })
    const et = `W/"${tag}"`; if (req.headers['if-none-match'] === et) return send(res, 304, null, { etag: et, 'cache-control': 'no-cache' })
    const P = pageFor(host), ae = req.headers['accept-encoding'] ?? '', e = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : 'raw'
    send(res, 200, req.method === 'HEAD' ? null : P[e], { 'content-type': 'text/html; charset=utf-8', etag: et, 'cache-control': 'no-cache', vary: 'accept-encoding', ...(e === 'raw' ? {} : { 'content-encoding': e }) })
  } catch (e) { console.error(e); res.headersSent ? res.end() : json(res, 500, { loi: 'Máy chủ gặp lỗi, thử lại sau nhé.' }) }
})
app.listen(+process.env.PORT || 4400, () => console.log('Cây thông chạy ở cổng', app.address().port, `, đang có ${db.cards.length} tấm thiệp`))
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { app.close(() => process.exit()); app.closeIdleConnections(); setTimeout(() => process.exit(), 3000) })
