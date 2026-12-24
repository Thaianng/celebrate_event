import '@fontsource-variable/big-shoulders-display'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/600.css'
import './style.css'
import cfg from './cauhinh.js'
import { taoRap } from './stage.js'
import { MOC, dungNguoi } from './pov.js'
import { dungTieng } from './sound.js'
const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), base = import.meta.env.BASE_URL, ten = (qs.get('ten') ?? cfg.ten).trim().slice(0, 24)
cfg.loi_ = ten ? [`Dành cho ${ten}`, ...cfg.loi] : cfg.loi
const chuSan = Promise.all(['480 80px', '640 80px'].map(k => document.fonts.load(`${k} "Big Shoulders Display Variable"`, 'Ghế LỐI RA ố ế 0123')))
if (qs.has('footage')) { // dùng cho tools/quay.cjs: xuất từng khung theo đúng giây
  document.body.innerHTML = '<canvas id="canh"></canvas>'
  window.initFilm = async (W, H) => { await chuSan; const r = await taoRap($('canh'), { base, cfg, giuHinh: true }); r.co(W, H, 4); return { gl: r.gl, r, draw: (t, o) => r.ve(t, o) } }
  window.tiengFilm = async D => { const x = new OfflineAudioContext(2, Math.round(D * 48000), 48000); dungTieng(x, x.destination, dungNguoi().buoc, 0); const b = await x.startRendering(); const a = new Float32Array(b.length * 2); for (let c = 0; c < 2; c++) { const s = b.getChannelData(c); for (let i = 0; i < s.length; i++) a[i * 2 + c] = s[i] } return a }
} else mo()
async function mo() {
  const it = matchMedia('(prefers-reduced-motion: reduce)').matches, tt = $('tt'); if (ten) $('tua').textContent = `${ten}, còn một ghế trống`
  if (it) { $('vao').textContent = 'Ngồi vào ghế'; $('ngoi').hidden = true; $('dan').textContent = 'Phim sắp chiếu. Máy của bạn đang tắt hiệu ứng chuyển động, nên bạn sẽ ngồi sẵn ở ghế F6.' }
  let rap; try { await chuSan; rap = await taoRap($('canh'), { base, cfg, bao: k => tt.textContent = `Đang bật đèn ${Math.min(99, k * 100 | 0)}%` }) } catch (e) { console.error(e); tt.textContent = 'Chưa mở được rạp. Trình duyệt cần WebGL 2 và kết nối ổn định; hãy tải lại trang hoặc thử máy khác.'; return }
  const muc = [1, .82, .68, .55, .42]; let q = matchMedia('(pointer: coarse)').matches ? 1 : 0, ms = 0, dem = 0
  const co = () => { const d = Math.min(devicePixelRatio, 1.75) * muc[q], w = innerWidth * d, k = Math.min(1, 2200 / w); rap.co(Math.max(2, w * k | 0), Math.max(2, innerHeight * d * k | 0), q > 1 ? 2 : 4) }; co(); addEventListener('resize', co)
  let t = 0, chay = false, truoc = performance.now(), dong = 0, mi = 0, nhay = null, kx = 0, ky = 0, ox = 0, oy = 0, keo = null, ctx = null, dungAm = null, tieng = true, vol = null, video = null, tFilm = 0
  const look = T => { const s = dong, k = Math.max(0, 1 - T / .8) + Math.min(1, Math.max(0, (T - MOC.het + 2) / 2)); return [ox + k * (Math.sin(s * .37) * .010 + Math.sin(s * .91 + 1) * .003), oy + k * Math.sin(s * .53 + 2) * .005, k * Math.sin(s * 1.7) * .0045] }
  const bang = s => { if (!ctx) { ctx = new AudioContext(); vol = ctx.createGain(); vol.gain.value = tieng ? 1 : 0; vol.connect(ctx.destination) } ctx.resume(); dungAm?.(); dungAm = dungTieng(ctx, vol, rap.nguoi.buoc, s, !!video) }
  const toi = (s) => { nhay = { t: 0, s } } // chớp mắt rồi mở ra ở giây khác
  const batDau = s => { $('mo').classList.add('an'); $('dk').hidden = false; $('goi').classList.remove('an'); setTimeout(() => $('goi').classList.add('an'), 5200); $('vao').disabled = $('ngoi').disabled = true; if (s) toi(s); else { chay = true; t = 0; bang(0) } }
  const GHE = 22.4; $('vao').onclick = () => batDau(it ? GHE : 0); $('ngoi').onclick = () => batDau(GHE); $('nhanh').onclick = () => toi(t < GHE ? GHE : MOC.mo); $('lai').onclick = () => { video?.pause(); toi(it ? GHE : .01) }
  $('tieng').onclick = () => { tieng = !tieng; if (vol) vol.gain.setTargetAtTime(tieng ? 1 : 0, ctx.currentTime, .05); if (video) video.muted = !tieng; $('tieng').textContent = tieng ? 'Tắt tiếng' : 'Bật tiếng'; $('tieng').setAttribute('aria-pressed', tieng) }
  const gan = src => { video?.pause(); video = document.createElement('video'); video.src = src; video.playsInline = true; video.preload = 'auto'; video.muted = !tieng; video.onerror = () => { video = null; rap.datPhim(null); goi('Không phát được phim này. Hãy thử tệp MP4 (H.264).') }; video.onloadeddata = () => { if (video) rap.datPhim(video) } }
  const goi = s => { $('goi').textContent = s; $('goi').classList.remove('an'); setTimeout(() => $('goi').classList.add('an'), 6000) }
  if (cfg.phim) gan(base + cfg.phim); $('chon').onclick = () => $('tep').click(); $('tep').onchange = e => { const f = e.target.files[0]; if (f) { gan(URL.createObjectURL(f)); toi(MOC.may - .4) } }
  // nhìn quanh bằng kéo hoặc phím mũi tên
  const cv = $('canh'); cv.onpointerdown = e => { keo = [e.clientX, e.clientY, kx, ky]; cv.setPointerCapture(e.pointerId) }; cv.onpointermove = e => { hienDK(); if (keo && chay) { const k = 1.5 / innerHeight; kx = Math.max(-1.25, Math.min(1.25, keo[2] + (e.clientX - keo[0]) * k)); ky = Math.max(-.7, Math.min(.7, keo[3] + (e.clientY - keo[1]) * k)) } }; cv.onpointerup = cv.onpointercancel = () => keo = null
  let an = 0; const hienDK = () => { $('dk').classList.remove('an'); clearTimeout(an); an = setTimeout(() => $('dk').classList.add('an'), 3500) }
  addEventListener('keydown', e => { const m = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; hienDK(); if (m && chay) { kx = Math.max(-1.25, Math.min(1.25, kx + m[0])); ky = Math.max(-.7, Math.min(.7, ky + m[1])); e.preventDefault() } })
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ctx?.suspend(); video?.pause() } else { truoc = performance.now(); ctx?.resume(); if (video && t > MOC.phim) video.play().catch(() => {}) } })
  const vong = now => {
    requestAnimationFrame(vong); if (document.hidden) return; const dt = Math.min(.1, (now - truoc) / 1000); truoc = now; dong += dt
    if (dt > 0 && dt < .1) { ms += dt; if (++dem == 50) { const a = ms / 50; if (a > .0235 && q < muc.length - 1) { q++; co() } ms = dem = 0 } }
    if (nhay) { nhay.t += dt; mi = Math.min(1, nhay.t / .16); if (nhay.t > .28) { t = nhay.s; kx = ky = ox = oy = 0; chay = true; if (video && t < MOC.phim) { video.pause(); video.currentTime = 0 } bang(t); nhay = null } } else mi = Math.max(0, mi - dt * 3.4)
    if (chay) t += dt; if (!keo) { const k = Math.exp(-dt / (t < MOC.cham ? 1.1 : 9)); kx *= k; ky *= k } const e = 1 - Math.exp(-dt * 11); ox += (kx - ox) * e; oy += (ky - oy) * e
    if (chay && video && t >= MOC.phim && video.paused && !video.ended) video.play().catch(() => {})
    $('nhanh').hidden = t > MOC.mo; $('nhanh').textContent = t < GHE ? 'Tới ghế ngồi' : 'Mở màn luôn'; $('chon').hidden = $('lai').hidden = t < MOC.phim + 1.5
    rap.ve(t, { look, mi, dt: .014, giuMay: it ? 30.8 : null })
  }
  rap.ve(0, { look }); tt.textContent = 'Có tiếng động. Hay nhất khi đeo tai nghe và xem trong phòng tối.'; $('vao').disabled = $('ngoi').disabled = false; requestAnimationFrame(n => { truoc = n; vong(n) }); window.rap = { get t() { return t }, get q() { return muc[q] }, toi }
}
