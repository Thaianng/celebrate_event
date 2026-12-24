// Máy chủ phát trang rạp phim. Nạp cả thư mục dist vào bộ nhớ lúc khởi động, nên build lại không ảnh hưởng tới khi khởi động lại.
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { brotliCompressSync } from 'node:zlib'
const D = join(import.meta.dirname, 'dist'), KIEU = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.bin': 'application/octet-stream' }
const tep = new Map(); for (const f of readdirSync(D, { recursive: true })) { const p = join(D, f); if (!statSync(p).isFile()) continue; const b = readFileSync(p), e = extname(f), br = /js|css|json/.test(e) ? brotliCompressSync(b) : null; tep.set('/' + f, { b, br, k: KIEU[e] ?? 'application/octet-stream', et: `"${createHash('sha1').update(b).digest('hex').slice(0, 16)}"`, cc: f.startsWith('assets/') ? 'public, max-age=31536000, immutable' : e === '.html' ? 'no-cache' : 'public, max-age=600' }) }
const trang = tep.get('/index.html').b.toString()
const app = createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), host = /^[\w.-]{1,120}(:\d+)?$/.test(q.headers.host ?? '') ? q.headers.host : 'localhost', H = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' }, gui = (c, b, h = {}) => { r.writeHead(c, { ...H, ...h }); r.end(q.method === 'HEAD' ? null : b) }
  if (q.method !== 'GET' && q.method !== 'HEAD') return gui(405)
  if (u.pathname === '/' && q.headers['x-forwarded-proto'] === 'http') return gui(301, null, { location: `https://${host}/${u.search}` })
  if (u.pathname === '/') return gui(200, trang.replace('</title>', `</title>\n<meta property="og:type" content="website"><meta property="og:title" content="Còn một ghế trống"><meta property="og:description" content="Phim sắp chiếu. Vào rạp thôi."><meta property="og:image" content="https://${host}/rap-phim.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`), { 'content-type': KIEU['.html'], 'cache-control': 'no-cache' })
  const f = tep.get(u.pathname); if (!f) return gui(404, 'Không có trang này.', { 'content-type': 'text/plain; charset=utf-8' })
  const h = { 'content-type': f.k, etag: f.et, 'cache-control': f.cc, 'accept-ranges': 'bytes', ...(f.br && { vary: 'accept-encoding' }) }; if (q.headers['if-none-match'] === f.et) return gui(304, null, h)
  const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''); if (m) { const a = +m[1], z = Math.min(m[2] ? +m[2] : Infinity, f.b.length - 1); return a > z ? gui(416, null, { 'content-range': `bytes */${f.b.length}` }) : gui(206, f.b.subarray(a, z + 1), { ...h, 'content-range': `bytes ${a}-${z}/${f.b.length}` }) } // để tua được phim
  f.br && /\bbr\b/.test(q.headers['accept-encoding'] ?? '') ? gui(200, f.br, { ...h, 'content-encoding': 'br' }) : gui(200, f.b, h)
})
app.listen(+process.env.PORT || 4400, () => console.log('Rạp phim chạy ở cổng', app.address().port, `, ${tep.size} tệp`))
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { app.close(() => process.exit()); app.closeIdleConnections(); setTimeout(() => process.exit(), 3000) })
