// Âm thanh tạo trực tiếp bằng Web Audio, không cần tải file nào.

function tone(ctx, out, freq, at, dur, gain = 0.2, type = 'triangle') {
  const osc = ctx.createOscillator(), g = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(g).connect(out)
  osc.start(at)
  osc.stop(at + dur)
}

// Tiếng giấy: tiếng ồn ngắn qua bộ lọc
function paper(ctx, out, at, dur, freq, gain) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = freq
  g.gain.value = gain
  src.connect(filter).connect(g).connect(out)
  src.start(at)
}

const snap = (c, o, t) => { paper(c, o, t, 0.07, 1500, 1.4); tone(c, o, 140, t, 0.08, 0.3, 'sine') }
const notes = (c, o, t, freqs, step, dur, gain) => freqs.forEach((f, i) => tone(c, o, f, t + i * step, dur, gain * 2))

export const SOUNDS = {
  deal: (c, o, t) => { for (let i = 0; i < 9; i++) paper(c, o, t + i * 0.07, 0.06, 2200 + i % 3 * 300, 0.7) },
  draw: (c, o, t) => paper(c, o, t, 0.13, 3000, 0.8),
  discard: snap,
  turn: (c, o, t) => tone(c, o, 880, t + 0.2, 0.25, 0.22, 'sine'),
  eat: (c, o, t) => { snap(c, o, t); notes(c, o, t + 0.05, [587, 880], 0.09, 0.2, 0.2) },
  send: (c, o, t) => { paper(c, o, t, 0.1, 2200, 0.9); tone(c, o, 660, t + 0.04, 0.12, 0.12) },
  lay: (c, o, t) => { for (let i = 0; i < 3; i++) snap(c, o, t + i * 0.09) },
  mom: (c, o, t) => notes(c, o, t, [330, 262, 196], 0.17, 0.3, 0.2),
  full: (c, o, t) => notes(c, o, t, [523, 659, 784, 1047, 784, 1047, 1319], 0.11, 0.35, 0.22),
  win: (c, o, t) => notes(c, o, t, [523, 659, 784, 1047], 0.12, 0.35, 0.2),
  // nhạc hiệu ở sảnh: giai điệu ngũ cung tự đặt, có bè trầm nhún nhảy
  theme: (c, o, t) => {
    [[0, 587], [1, 659], [2, 784], [3, 659], [4, 880], [6, 784], [7, 880], [8, 988], [10, 1175], [11, 988], [12, 1175]]
      .forEach(([k, f]) => tone(c, o, f, t + k * 0.13, k === 12 ? 0.6 : 0.24, 0.3))
    ;[[0, 196], [2, 294], [4, 220], [6, 294], [8, 196], [10, 294], [12, 196]].forEach(([k, f]) => tone(c, o, f, t + k * 0.13, 0.22, 0.25, 'sine'))
  },
  siren: (c, o, t) => { for (let i = 0; i < 6; i++) tone(c, o, i % 2 ? 622 : 830, t + i * 0.22, 0.24, 0.16) },
  whoosh: (c, o, t) => paper(c, o, t, 0.5, 900, 1.6),
  lose: (c, o, t) => notes(c, o, t, [440, 392, 330], 0.18, 0.35, 0.16),
}

// Các tiếng cần phát sau hành động `a` của ghế `t`; `s` là thế bài sau đó, ghế 0 là người chơi
export function soundsFor(s, a, t) {
  if (s.phase === 'end') return [s.result.winner ? 'lose' : s.result.type === 'u' ? 'full' : 'win']
  const own = a.type === 'lay' && !s.table[t].length ? 'mom' : a.type
  return s.turn === 0 && t !== 0 ? [own, 'turn'] : [own]
}

let ctx, out

// Trình duyệt chỉ cho phát tiếng sau khi người dùng chạm; iOS còn tắt tiếng mỗi khi rời app
export function unlock() {
  if (!globalThis.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    out = ctx.createGain()
    out.gain.value = 0.6
    out.connect(ctx.destination)
  }
  return ctx.state === 'running' ? undefined : ctx.resume().catch(() => {})
}

export function playSound(name) {
  if (ctx?.state === 'running') SOUNDS[name](ctx, out, ctx.currentTime)
}

// ---- Giọng đọc tiếng Việt có sẵn trong máy; máy không có thì chỉ hiện chữ ----
const speech = globalThis.speechSynthesis
speech?.getVoices() // danh sách giọng nạp dần, gọi sớm để lúc cần đã có
let speechReady = false, speakTimer

// iOS chỉ cho nói sau khi đã gọi speak() một lần ngay trong cú chạm
export function unlockSpeech() {
  if (speechReady || !speech) return
  speechReady = true
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  speech.speak(u)
}

export function speak(text, delay = 0) {
  hush()
  speakTimer = setTimeout(() => {
    const voices = speech?.getVoices().filter(v => /^vi/i.test(v.lang)) ?? []
    if (!voices.length) return
    const u = new SpeechSynthesisUtterance(text.replace(/^\P{L}+/u, '')) // bỏ emoji đầu câu
    u.voice = voices.find(v => v.localService) ?? voices[0] // giọng trong máy thì đọc được cả khi mất mạng
    u.lang = 'vi-VN'
    u.rate = 1.05
    speech.speak(u)
  }, delay)
}

export function hush() {
  clearTimeout(speakTimer)
  speech?.cancel()
}
