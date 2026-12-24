// Toàn bộ âm thanh tổng hợp bằng WebAudio, không có file nào.
import { T, headTime } from './film.js'
// Đêm thánh vô cùng (Gruber, 1818): [nốt MIDI, số phách]
const M = [67, 1.5, 69, .5, 67, 1, 64, 3, 67, 1.5, 69, .5, 67, 1, 64, 3, 74, 2, 74, 1, 71, 3, 72, 2, 72, 1, 67, 3, 69, 2, 69, 1, 72, 1.5, 71, .5, 69, 1, 67, 1.5, 69, .5, 67, 1, 64, 3, 69, 2, 69, 1, 72, 1.5, 71, .5, 69, 1, 67, 1.5, 69, .5, 67, 1, 64, 3, 74, 2, 74, 1, 77, 1.5, 74, .5, 71, 1, 72, 3, 76, 3, 72, 1.5, 67, .5, 64, 1, 67, 1.5, 65, .5, 62, 1, 60, 6]
const CH = { C: [48, 55, 64], G: [43, 55, 62], F: [41, 57, 60] }, BARS = [...'CCCCGGCCFFCCFFCCGGCCCGCC'], BEAT = .66
export const makeSound = () => {
  let x, out, rev, hum, next = 0, muted = false, nz
  const hz = m => 440 * 2 ** ((m - 69) / 12)
  const env = (t, a, g, d, dest = out) => { const v = x.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(1e-4, t + a + d); v.connect(dest); return v }
  const osc = (type, f, t, d, dest) => { const o = x.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + d); return o }
  const bell = (m, t, g = .12, d = 2, wet = .5) => { const v = env(t, .004, g, d); const w = x.createGain(); w.gain.value = wet; v.connect(w).connect(rev); for (const [r, a] of [[1, 1], [2.76, .28], [5.4, .1]]) { const e = env(t, .003, a, d / r ** .7, v); osc('sine', hz(m) * r, t, d + .1, e) } }
  const noise = (t, d, g, type, f0, f1, q = 1, dest = out) => { const s = x.createBufferSource(); s.buffer = nz; s.loop = true; const b = x.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); const v = x.createGain(); v.gain.setValueAtTime(1e-4, t); s.connect(b).connect(v).connect(dest); s.start(t, Math.random()); s.stop(t + d + .1); v.gain.setValueAtTime(g, t); return v.gain }
  const loop = t0 => { let t = t0; for (let i = 0; i < M.length; i += 2) { bell(M[i] + 12, t, .075, 2.6, .8); t += M[i + 1] * BEAT } BARS.forEach((b, i) => CH[b].forEach((n, k) => bell(n + 12, t0 + (i * 3 + k) * BEAT, .03, 2.2, .9))); return t0 + 74 * BEAT }
  return {
    get muted() { return muted },
    start() {
      if (x) return x.resume(); const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; x = new Ctx()
      const lim = x.createDynamicsCompressor(); out = x.createGain(); out.gain.value = muted ? 0 : .85; out.connect(lim).connect(x.destination)
      nz = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      const ir = x.createBuffer(2, x.sampleRate * 3.2, x.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2 }
      rev = x.createConvolver(); rev.buffer = ir; const rg = x.createGain(); rg.gain.value = .55; rev.connect(rg).connect(out)
      const o = x.createOscillator(), lp = x.createBiquadFilter(); hum = x.createGain(); hum.gain.value = 0; o.type = 'sawtooth'; o.frequency.value = 50; lp.frequency.value = 260; o.connect(lp).connect(hum).connect(out); o.start()
    },
    hum(v) { if (x) hum.gain.setTargetAtTime(v * .09, x.currentTime, .06) },
    film() {
      if (!x) return; const t = x.currentTime + .01, at = s => t + s; hum.gain.setTargetAtTime(0, at(.3), .3)
      noise(t, .05, .9, 'highpass', 1800, 900); osc('square', 90, t, .05, env(t, .001, .3, .05)); for (let i = 0; i < 9; i++) noise(at(.03 + Math.random() * .5), .04 + Math.random() * .05, .35, 'bandpass', 5200, 1500 + Math.random() * 3000, 3) // cạch, xẹt lửa
      const g = noise(at(.5), T.top - .5, .001, 'bandpass', 260, 2600, .8); g.exponentialRampToValueAtTime(.16, at(2.6)); g.linearRampToValueAtTime(.3, at(10)); g.linearRampToValueAtTime(.42, at(12.6)); g.exponentialRampToValueAtTime(1e-4, at(T.hush + .1)) // gió rít
      for (const [k, dt] of [[1, -6], [1.5, 7], [2, 3]]) { const v = x.createGain(), lp = x.createBiquadFilter(); lp.frequency.setValueAtTime(200, at(.4)); lp.frequency.exponentialRampToValueAtTime(2600, at(12.8)); v.gain.setValueAtTime(1e-4, at(.4)); v.gain.linearRampToValueAtTime(.045, at(3)); v.gain.linearRampToValueAtTime(.075, at(12.6)); v.gain.linearRampToValueAtTime(1e-4, at(13.25)); lp.connect(v).connect(out); const o = osc('sawtooth', 55 * k, at(.4), 13, lp); o.detune.value = dt; o.frequency.setValueAtTime(55 * k, at(3.9)); o.frequency.exponentialRampToValueAtTime(220 * k, at(12.9)) }
      for (let i = 0; i < 22; i++) { const s = at(.6 + i * .56); noise(s, .05, .12, 'bandpass', 6000, 2500, 5) }
      const sc = [0, 2, 4, 7, 9], n = 58; for (let i = 0; i < n; i++) bell(60 + sc[i % 5] + 12 * Math.floor(i / 5 % 3 + i / 29), at(headTime(1 + i / n)), .05 + .03 * i / n, .9, .7) // mỗi chùm đèn một nốt
      bell(84, at(T.top), .16, 3, 1); bell(91, at(T.top + .06), .1, 3, 1)
      const inh = noise(at(13.5), 1.05, .001, 'bandpass', 300, 5200, 1.4); inh.exponentialRampToValueAtTime(.32, at(14.5)); inh.linearRampToValueAtTime(1e-4, at(14.57)) // hít vào
      const B = at(T.boom + .06), s = osc('sine', 120, B, 3.4, env(B, .004, 1.1, 3.2)); s.frequency.exponentialRampToValueAtTime(27, B + 1.3)
      noise(B, 2.8, .9, 'lowpass', 9000, 90).exponentialRampToValueAtTime(1e-4, B + 2.8); noise(B + .1, 4.5, .16, 'highpass', 7000, 2600, .5, rev).exponentialRampToValueAtTime(1e-4, B + 4.5); noise(B + 1.35, .8, .45, 'lowpass', 2600, 160).exponentialRampToValueAtTime(1e-4, B + 2.15)
      ;[48, 55, 60, 64, 67, 72, 76].forEach((m, i) => { const v = env(B + .3, 1.3, .035, 7); v.connect(rev); for (const c of [-8, 8]) osc('triangle', hz(m), B + .3, 8.5, v).detune.value = c; bell(m + 24, B + .5 + i * .11, .06, 3, 1) })
      next = B + 5.6
    },
    skip() { if (x) { out.gain.cancelScheduledValues(0); const o = out; o.gain.setTargetAtTime(0, x.currentTime, .05); setTimeout(() => o.disconnect(), 400); out = x.createGain(); out.gain.value = muted ? 0 : .85; out.connect(x.destination); const rg = x.createGain(); rg.gain.value = .55; const r2 = x.createConvolver(); r2.buffer = rev.buffer; rev = r2; rev.connect(rg).connect(out); [60, 64, 67, 72, 76].forEach((m, i) => bell(m + 12, x.currentTime + .1 + i * .1, .08, 3, 1)); next = x.currentTime + 3 } },
    tick() { if (x && next && x.currentTime > next - .5) next = loop(Math.max(next, x.currentTime + .1)) },
    chime() { if (x) [79, 84, 88].forEach((m, i) => bell(m, x.currentTime + i * .09, .1, 2, .9)) },
    mute(v) { muted = v; if (x) out.gain.setTargetAtTime(v ? 0 : .85, x.currentTime, .08) },
    pause(v) { if (x) v ? x.suspend() : x.resume() },
  }
}
