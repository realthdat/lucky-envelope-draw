import winUrl from './assets/floraphonic-you-win-sequence-3.mp3'

let ac, out, win, on = true

/* Mở âm thanh; trình duyệt chỉ cho phép sau khi người dùng chạm vào trang */
export function wake() {
  if (!ac) {
    ac = new AudioContext()
    out = ac.createGain()
    out.gain.value = on ? 0.5 : 0
    out.connect(ac.createDynamicsCompressor()).connect(ac.destination)
    fetch(winUrl).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { win = b }).catch(e => console.warn('Không tải được nhạc giải lớn', e))
  }
  if (ac.state === 'suspended') ac.resume()
}

export function toggle() {
  on = !on
  if (ac) out.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.03)
  return on
}

/* Một nốt tắt dần, có thể trượt cao độ từ f tới f2 */
function tone(f, at, dur, vol, type = 'sine', f2 = f) {
  if (!ac) return
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.4)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + dur)
}

const drum = (at, vol) => { tone(150, at, 0.4, vol, 'sine', 62); tone(320, at, 0.07, vol * 0.35, 'triangle', 140) }

/* Tiếng đàn gảy khi ngắt bao khỏi cành */
export const pluck = () => [587, 880, 1175].forEach((f, i) => { tone(f, i * 0.07, 0.9, 0.22, 'triangle'); tone(f * 2, i * 0.07, 0.35, 0.06) })

/* Trống dồn nhanh dần trước lúc mở */
export function roll() {
  let t = 0
  for (let i = 0; i < 12; i++) { drum(t, 0.25 + i * 0.045); t += 0.17 - i * 0.009 }
}

/* Tiếng chiêng và chuỗi nốt ngũ cung khi lộc hiện ra */
export function gong() {
  drum(0, 0.9)
  ;[[110, 0.5], [163, 0.3], [221, 0.24], [297, 0.16], [410, 0.09]].forEach(([f, v], i) => tone(f, 0, 3.4 - i * 0.45, v, 'sine', f * 0.985))
  ;[587, 659, 784, 880, 1047, 1175].forEach((f, i) => tone(f, 0.25 + i * 0.09, 1.1, 0.14, 'triangle'))
}

/* Tiếng ồn lọc qua dải tần: đi qua các mốc [giây, tần số, âm lượng] */
function noise(at, points, q = 1.2) {
  if (!ac) return
  const t = ac.currentTime + at, len = points.at(-1)[0], buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain()
  s.buffer = buf
  f.type = 'bandpass'
  f.Q.value = q
  points.forEach(([sec, hz, vol], i) => {
    const how = i ? 'linearRampToValueAtTime' : 'setValueAtTime'
    f.frequency[how](hz, t + sec)
    g.gain[how](vol, t + sec)
  })
  s.connect(f).connect(g).connect(out)
  s.start(t)
}

/* Cơn gió xuân khi đổi ngày đêm */
export function wind() {
  noise(0, [[0, 260, 0], [1.9, 1100, 0.3], [4.6, 300, 0]])
  ;[587, 659, 784, 880, 1047, 1175, 1319].forEach((n, i) => tone(n, 2.6 + i * 0.16, 1.2, 0.09, 'triangle'))
}

/* Tiếng dâng lên trong lúc bao rung */
export function riser(sec) {
  noise(0, [[0, 300, 0], [sec * 0.95, 4200, 0.35], [sec, 4200, 0]], 2)
}

/* Tiếng nổ trầm và tràng pháo lách tách theo sau */
export function boom() {
  tone(130, 0, 1.1, 1, 'sine', 34)
  noise(0, [[0, 900, 0.9], [0.12, 500, 0.4], [0.7, 160, 0]], 0.5)
  for (let i = 0; i < 16; i++) noise(0.18 + i * 0.075 + Math.random() * 0.05, [[0, 1500 + Math.random() * 2200, 0.5 - i * 0.022], [0.05, 900, 0]], 0.8)
}

/* Nhạc chiến thắng của giải lớn nhất; chưa tải kịp thì dùng tiếng chiêng */
export function victory() {
  if (!win) return gong()
  const s = ac.createBufferSource(), g = ac.createGain()
  s.buffer = win
  g.gain.value = 1.6
  s.connect(g).connect(out)
  s.start()
}

/* Tiếng vó dồn từ xa tới gần, mỗi nhịp phi là ba tiếng gõ */
export function gallop(sec, stride) {
  noise(0, [[0, 60, 0], [sec, 140, 0.9]], 0.7)
  for (let t = 0; t < sec; t += stride) for (const [d, v] of [[0, 0.7], [0.09, 0.8], [0.18, 1]]) {
    const near = 0.12 + 0.8 * ((t + d) / sec) ** 2
    tone(120, t + d, 0.16, v * near, 'sine', 48)
    noise(t + d, [[0, 1100, v * near * 0.5], [0.05, 500, 0]], 0.9)
  }
}

/* Tiếng gió rít khi dê nhảy chậm qua đầu người xem */
export function whoosh(sec) {
  noise(0, [[0, 200, 0], [sec * 0.35, 420, 0.35], [sec * 0.8, 700, 0.5], [sec * 0.95, 3800, 1], [sec, 3800, 0]], 1)
  tone(70, 0, sec, 0.6, 'sine', 38)
}
