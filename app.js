import { newGame, act, best, canEat, canSend, canDiscard, hasLaid, points, rank, suit } from './game.js'
import { answer, grade, view, isolated, prospects, LEVELS } from './ai.js'
import { joke, line, reactions } from './talk.js'
import { MOOD, face, hand, tint } from './faces.js'
import { TIPS, setup } from './book.js'
import { hush, playSound, soundsFor, speak, unlock, unlockSpeech } from './sound.js'

const $ = id => document.getElementById(id)
const NAMES = ['Bạn', 'Cô Hoa', 'Bác Tư', 'Anh Dũng']
const ICONS = ['🐣', '🐔', '🦊', '👑'] // theo thứ tự LEVELS
const THEMES = { chieu: 'Chiếu cói', casino: 'Casino', viahe: 'Vỉa hè', tet: 'Ngày Tết', sakura: 'Anh đào' }
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const SUITS = ['♠', '♣', '♦', '♥']
const SPOKEN = ['bích', 'chuồn', 'rô', 'cơ']
const wait = ms => new Promise(r => setTimeout(r, ms))
const label = c => RANKS[rank(c) - 1] + SUITS[suit(c)] + '\uFE0E'
const signed = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'

// levels: trình độ của ba người chơi máy (ghế 1..3). totals: điểm cộng dồn, riêng cho từng bộ trình độ
// mode: 'play' | 'practice'. parked: ván và trình độ máy của chế độ kia, để hai chế độ không xoá ván của nhau
let app = { mode: 'play', levels: [1, 1, 1], totals: {}, s: null, bySuit: false, msg: '', theme: 'chieu', talk: true, sound: true, scenes: true, jokes: true, told: [], parked: { s: null, levels: [0, 0, 0], msg: '' } }
try {
  const old = JSON.parse(localStorage.getItem('tala'))
  if (old && 'level' in old) { // bản trước: cả ba máy chung một mức
    old.levels = Array(3).fill(old.level)
    old.totals = Object.fromEntries(old.totals.map((t, l) => [[l, l, l].join(), t]))
    delete old.level
  }
  app = { ...app, ...old }
} catch { /* dữ liệu lưu bị hỏng hoặc bị chặn: chơi từ đầu */ }
// Các công tắc đã ẩn: luôn bật, kể cả với máy từng tắt ở bản trước
Object.assign(app, { sound: true, scenes: true, jokes: true, talk: true })
let selected = null, fresh = null
let undo = [], tip = '', verdict = '' // chỉ dùng khi luyện tập
let grading = null // lượt chấm mới nhất
let why = null // { v, mine, other }: thế bài và hai nước để giải thích lời chấm
let reading = null // đang mở bảng giải thích; ván chờ đọc xong
let rated = { at: -1 } // kết quả tính cho thế bài hiện tại, Gợi ý và chấm điểm dùng chung
let moves = 0 // tăng mỗi khi thế bài đổi, để bỏ gợi ý đã cũ
let moods = {}, changed = [] // biểu cảm đang hiện của từng ghế, và ghế vừa đổi biểu cảm
let scene = null // cảnh tung chiêu đang chạy
let speech = {}, slowTimer // speech[ghế]: câu đang hiện trong bong bóng
let round = 0 // tăng khi bỏ ván, để vòng lặp của ván cũ tự dừng

const totals = () => app.totals[app.levels.join()] ??= [0, 0, 0, 0]
const practice = () => app.mode === 'practice'
const badge = i => i ? `<span class="lv" role="img" aria-label="trình độ ${LEVELS[app.levels[i - 1]]}" title="${LEVELS[app.levels[i - 1]]}">${ICONS[app.levels[i - 1]]}</span>` : ''

// Bình thường thì mặt thản nhiên; đã móm thì khóc tới hết ván
const moodOf = i => moods[i] ?? (app.s && hasLaid(app.s, i) && !app.s.table[i].length ? 'cry' : 'calm')
const avatar = i => i ? `<span class="ava">${face(i, moodOf(i))}${badge(i)}</span>` : ''

function save() {
  try { localStorage.setItem('tala', JSON.stringify(app)) } catch { /* bộ nhớ bị chặn: vẫn chơi được */ }
}

// ---- Máy chơi ----
let worker = null, pending = new Map(), asks = 0
try {
  worker = new Worker('ai.js', { type: 'module' })
  worker.onmessage = ({ data }) => { pending.get(data.id)?.resolve(data.reply); pending.delete(data.id) }
  worker.onerror = () => { // không có module worker: tính ngay trên trang
    worker = null
    for (const p of pending.values()) p.resolve(answer(p))
    pending.clear()
  }
} catch { worker = null }

function ask(level, pair, v = view(app.s, app.s.turn)) {
  const job = { view: v, level, pair }
  if (!worker) return Promise.resolve(answer(job))
  return new Promise(resolve => {
    pending.set(++asks, { ...job, resolve })
    worker.postMessage({ ...job, id: asks })
  })
}

function rating() {
  if (rated.at !== moves) rated = { at: moves, reply: ask(null) }
  return rated.reply
}

// ---- Diễn biến ván ----
function describe(s, a) {
  const who = NAMES[s.turn]
  if (a.type === 'eat') return `${who} ăn ${label(s.last.card)} của ${NAMES[s.last.from].replace('Bạn', 'bạn')}`
  if (a.type === 'draw') return `${who} bốc bài`
  if (a.type === 'lay') return best(s.hands[s.turn], s.eaten[s.turn]).melds.length || s.table[s.turn].length ? `${who} hạ bài` : `${who} móm`
  if (a.type === 'send') return `${who} gửi ${label(a.card)}`
  return `${who} đánh ${label(a.card)}`
}

function play(a) {
  const { s } = app, me = s.turn === 0
  app.msg = describe(s, a)
  const had = new Set(s.hands[0])
  tip = ''
  moves++
  const t = s.turn, last = s.last
  act(s, a)
  if (s.phase === 'end') speech = {}
  if (app.sound) soundsFor(s, a, t).forEach(playSound)
  if (s.phase === 'end') moods = {}
  // lời thoại thì lúc nói lúc không, còn nét mặt luôn đổi theo sự kiện
  for (const [seat, event] of reactions(s, a, t, last, () => 0)) if (event !== 'idle') feel(seat, event)
  if (s.result?.type === 'u') for (const i of [1, 2, 3]) if (i !== s.result.winner) feel(i, 'lose')
  for (const [seat, event] of reactions(s, a, t, last)) say(seat, event)
  if (s.result?.type === 'u') cutIn('Ù!!!', s.result.winner ? [s.result.winner] : [1, 2, 3], NAMES[s.result.winner])
  else if (a.type === 'eat' && hasLaid(s, last.from)) cutIn('Ăn chốt!', [t || last.from], NAMES[t])
  else if (a.type === 'eat' && Math.random() < 0.7) cutIn(`Ăn ${label(last.card)}!`, [t || last.from], NAMES[t], 1200) // ăn thường xảy ra nhiều nên cảnh ngắn
  if (s.result?.type === 'u') app.msg = `${NAMES[s.result.winner]} ù`
  if (me) {
    selected = null
    fresh = a.type === 'draw' || a.type === 'eat' ? s.hands[0].find(c => !had.has(c)) ?? null : null
  }
  if (a.type === 'discard' && s.phase !== 'end') maybeJoke()
  if (s.phase === 'end' && !practice()) s.money.forEach((m, i) => { totals()[i] += m })
  save()
  render()
  if (a.type === 'discard' && app.theme === 'sakura') setTimeout(blossom, 250, a.card) // lúc lá bài vừa chạm bàn
}

const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Mặt bàn anh đào: lá bài đập xuống làm cánh hoa bung ra
function blossom(card) {
  const el = document.querySelector(`#game [data-c="${card}"]`)
  if (!el || calmMotion()) return
  const r = el.getBoundingClientRect(), box = document.createElement('div')
  box.className = 'burst'
  box.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`
  box.innerHTML = '<b></b>' + '<i></i>'.repeat(12)
  document.body.append(box)
  el.animate([{ scale: 1.25 }, { scale: 0.94 }, { scale: 1 }], { duration: 220, easing: 'ease-out' })
  box.firstChild.animate([{ scale: 0.2, opacity: 0.9 }, { scale: 1, opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' })
  box.querySelectorAll('i').forEach((petal, i) => {
    const angle = (i + Math.random()) / 12 * 2 * Math.PI, far = 45 + Math.random() * 45
    const x = Math.cos(angle) * far, y = Math.sin(angle) * far, turn = Math.random() * 540 - 270
    petal.animate([
      { transform: 'scale(.3)', opacity: 1 },
      { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(${x * 1.25}px, ${y + 55}px) rotate(${turn * 1.6}deg)`, opacity: 0 },
    ], { duration: 950, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' })
  })
  setTimeout(() => box.remove(), 1000)
}

function feel(seat, event) {
  const mood = moods[seat] = MOOD[event]
  changed.push(seat)
  setTimeout(() => {
    // hết ván thì giữ nét mặt để hiện trong bảng kết quả
    if (moods[seat] !== mood || app.s.phase === 'end') return
    delete moods[seat]
    const el = document.querySelector(`.p${seat} .face`)
    if (el) el.outerHTML = face(seat, moodOf(seat))
  }, 3500)
}

// Cảnh lướt qua màn hình khi ù, ăn chốt hoặc ăn thường; ván chờ cảnh xong, chạm để bỏ qua
function cutIn(title, seats, name, ms = 2200) {
  if (!app.scenes) return
  const box = $('cutin')
  box.innerHTML = `<div class="lines"></div><div class="band" style="--tint:${tint(seats[0])}">${seats.map(i => face(i, moodOf(i))).join('')}</div>
    <p><small>${name}</small>${title}</p>`
  ;(document.querySelector('dialog[open]') ?? document.body).append(box) // bảng đang mở che mọi thứ nằm ngoài nó
  box.style.setProperty('--time', `${ms}ms`)
  box.hidden = false
  if (app.sound) playSound('whoosh')
  scene = new Promise(done => {
    const close = () => { box.hidden = true; box.onclick = null; scene = null; done() }
    const timer = setTimeout(close, ms)
    box.onclick = () => { clearTimeout(timer); close() }
  })
}

// Câu đùa: ở sảnh hiện thay lời giới thiệu, trong ván thì Bác Tư nói
let quip = null, quipAt = 0
function tellJoke(j, intro) {
  if (!app.sound) return
  playSound(j.siren ? 'siren' : intro ?? 'turn')
  speak(j.text, j.siren ? 1400 : intro ? 2300 : 500)
}

function maybeJoke() {
  // trung bình khoảng một câu mỗi ván, cách nhau ít nhất 45 giây
  if (!app.jokes || !app.talk || app.drill || scene || speech[2] || Date.now() - quipAt < 45000 || Math.random() > 0.06) return
  const j = joke(app.told)
  quipAt = Date.now()
  say(2, null, j.text, 5500)
  tellJoke(j)
}

function say(seat, event, words, ms = 3200) {
  if (!app.talk) return
  const text = speech[seat] = words ?? line(event, seat)
  setTimeout(() => {
    // hết ván thì giữ câu cuối để hiện trong bảng kết quả
    if (speech[seat] !== text || app.s.phase === 'end') return
    delete speech[seat]
    document.querySelector(`.p${seat} .say`)?.remove()
  }, ms)
}

async function run() {
  const id = ++round
  const { s } = app
  render()
  while (s.phase !== 'end' && s.turn !== 0) {
    await scene
    if (id !== round) return
    const [a] = await Promise.all([ask(app.levels[s.turn - 1]), wait(s.phase === 'draw' ? 550 : 750)])
    await reading
    if (id !== round) return
    play(a)
  }
  if (s.phase === 'end') {
    await Promise.all([wait(900), grading, scene])
    await reading
    if (id === round) showEnd()
  }
}

function human(a) {
  clearVerdict()
  if (practice()) {
    undo.push({ s: structuredClone(app.s), msg: app.msg })
    if (a.type !== 'lay' && a.type !== 'send') grading = judge(a, view(app.s, 0))
  }
  play(a)
  if (app.s.turn !== 0 || app.s.phase === 'end') run()
}

// ---- Cẩm nang ----
const suits = html => html.replace(/[♠♣♦♥]/g, '$&\uFE0E') // giữ ký hiệu chất, không thành emoji
const drill = () => TIPS.find(t => t.id === app.drill)

function resetTable() {
  speech = {}
  moods = {}
  clearVerdict()
  undo = []
  tip = ''
  selected = fresh = null
  moves++
}

function openBook() {
  const at = app.drill
  leaveDrill()
  showHome()
  $('tips').innerHTML = TIPS.map((t, i) => `${t.group === TIPS[i - 1]?.group ? '' : `<h3>${t.group}</h3>`}
    <details name="tip" ${t.id === at ? 'open' : ''}><summary>${t.title}</summary><div class="tip">${suits(t.text)}
      <button type="button" class="main" data-drill="${t.id}">Chơi thử thế bài này</button></div></details>`).join('')
  $('book').showModal()
  $('tips').querySelector('[open]')?.scrollIntoView({ block: 'nearest' })
}

// Ván đang dở được cất vào app.back trong lúc chơi thử, về Cẩm nang thì trả lại
function startDrill(id) {
  const { mode, s, levels, msg } = app
  if (!app.drill) app.back = { mode, s, levels, msg }
  Object.assign(app, { drill: id, mode: 'practice', levels: [2, 2, 2], msg: '' })
  app.s = setup(drill())
  resetTable()
  $('book').close()
  document.body.classList.remove('home')
  save()
  run()
}

function leaveDrill() {
  if (!app.drill) return
  Object.assign(app, app.back, { drill: null, back: null })
  resetTable()
  save()
}

function clearVerdict() {
  verdict = ''
  grading = why = null
}

const moveName = (a, last) => a.type === 'eat' ? `ăn ${label(last.card)}` : a.type === 'draw' ? 'bốc' : `${a.type === 'send' ? 'gửi' : 'đánh'} ${label(a.card)}`
const cap = x => x[0].toUpperCase() + x.slice(1)
const decimal = (n, digits) => n.toFixed(digits).replace('.', ',').replace('-', '−')

async function judge(a, v) {
  const reply = rating()
  await null // để `grading` được gán trước khi so
  const mine = grading
  const { arms, pick } = await reply, g = grade({ arms, pick }, a)
  if (mine !== grading || !g) return
  const name = x => moveName(x, v.last), you = cap(name(a)), more = () => decimal(g.gap, 1)
  // đã đi đúng nước tốt nhất thì so với nước tốt thứ nhì
  const rivals = arms.filter(x => x.action.type !== a.type || x.action.card !== a.card)
  why = { v, quick: g.gap, mine: a, other: rivals.includes(arms[pick]) ? arms[pick].action : rivals.reduce((x, y) => y.mean > x.mean ? y : x).action }
  verdict = {
    good: () => `✅ ${you}: chuẩn.`,
    ok: () => `🟡 ${you}: tạm được. ${cap(name(g.best))} lợi hơn khoảng ${more()} điểm.`,
    bad: () => `❌ ${you}: nước dở. Nên ${name(g.best)}, lợi hơn khoảng ${more()} điểm.`,
    send: () => `❌ ${you}: quên gửi. Nên gửi ${label(g.best.card)} trước.`,
  }[g.mark]()
  $('grade').innerHTML = verdictHtml()
}

const verdictHtml = () => verdict ? `${verdict} <button type="button" class="ask" data-do="why">Tại sao?</button>`
  : app.drill && !undo.length ? `🎯 ${suits(drill().goal)}` : ''

async function explain() {
  const { v, mine, other, quick } = why, text = $('why-text'), name = a => cap(moveName(a, v.last))
  let close
  reading = new Promise(done => { close = done })
  $('why').addEventListener('close', () => { reading = null; close() }, { once: true })
  if (other.type === 'send') {
    $('why').showModal()
    text.innerHTML = `<p><b>${name(other)} vào phỏm trên bàn thì bớt được ${rank(other.card)} điểm rác.</b></p>
      <p>Gửi không mất lượt: gửi xong bạn vẫn đánh một lá như thường. Đánh trước là hết lượt, lá đó nằm lại trên tay và bị tính điểm.</p>`
    return
  }
  // 10 J Q K A bích: năm lá xoè ra trên tay Thần bài
  text.innerHTML = `<div class="thinker"><div aria-hidden="true">${face(4, 'smug')}<div class="spread">${[36, 40, 44, 48, 0].map(c => small(c)).join('')}</div>${hand}</div>
    <p>Thần bài đang nhẩm hàng nghìn ván<span class="dots"><i>.</i><i>.</i><i>.</i></span></p></div>
    <button type="button" class="main" disabled>Xem</button>`
  $('why').showModal()
  const [r] = await Promise.all([ask(null, [mine, other], v), wait(1500)]) // máy nhanh cũng kịp thấy cảnh xoè bài
  const see = text.querySelector('button')
  if (why?.v !== v || !$('why').open || !see) return
  text.querySelector('p').textContent = 'Thần bài nhẩm xong rồi!'
  see.disabled = false
  see.focus()
  see.onclick = () => {
    text.innerHTML = whyHtml(v, [mine, other], r, name, quick)
    $('why').scrollTop = 0
    $('why-close').focus({ preventScroll: true })
  }
}

function whyHtml(v, moves, { n, sides, gap, err }, name, quick) {
  const close = Math.abs(gap) <= 2 * err, win = gap > 0 ? 0 : 1, up = sides[win], down = sides[1 - win]
  const gain = k => up[k] - down[k]
  const top = ['ate', 'fed', 'full', 'rank'].reduce((a, k) => gain(k) > gain(a) ? k : a)
  const reason = {
    ate: 'về sau ăn được nhiều bài hơn',
    fed: 'ít bị người khác ăn bài hơn',
    full: gain('won') > 0 ? 'dễ ù hơn' : 'ít bị nhà khác ù trước hơn',
    rank: gain('mom') < 0 ? 'ít bị móm hơn' : 'cuối ván xếp hạng cao hơn',
  }[top]
  const lead = close ? `Hai nước này gần như ngang nhau, chọn nước nào cũng được.`
    : `${name(moves[win])} lợi hơn khoảng ${decimal(Math.abs(gap), 1)} điểm mỗi ván, chủ yếu vì ${reason}.`
  const percent = x => `${Math.round(x * 100)}%`, score = x => (x > 0 ? '+' : '') + decimal(x, 2)
  const line = (title, k, show) => `<tr class="${!close && k === top ? 'top' : ''}"><th scope="row">${title}</th>${sides.map(x => `<td>${show(x[k])}</td>`).join('')}</tr>`
  // lời chấm phải ra nhanh nên thử ít ván; con số ở đây đáng tin hơn
  const fix = quick && Math.abs(quick + gap) >= 0.3 ? `<p>Lời chấm nhanh lúc nãy ước tính ${decimal(quick, 1)} điểm. So kỹ hơn thì ra con số trên.</p>` : ''
  return `<p><b>${lead}</b></p>${fix}
    ${moves.map(a => `<div class="move">${a.type === 'draw' ? '' : small(a.type === 'eat' ? v.last.card : a.card)}<div><b>${name(a)}</b>${a === moves[0] ? ' (bạn chọn)' : ''}<ul>${facts(v, a).map(x => `<li>${x}</li>`).join('')}</ul></div></div>`).join('')}
    <p>Máy đánh thử ${n.toLocaleString('vi')} ván cho mỗi nước, bài các nhà chia giống hệt nhau:</p>
    <table><thead><tr><td></td>${moves.map(a => `<th scope="col">${name(a)}</th>`).join('')}</tr></thead>
      <tbody>${line('Về nhất', 'first', percent)}${line('Ù', 'won', percent)}${line('Móm', 'mom', percent)}</tbody>
      <tbody><tr><th colspan="3" scope="rowgroup">Điểm trung bình mỗi ván</th></tr>
      ${line('Ăn bài', 'ate', score)}${line('Bị ăn bài', 'fed', score)}${line('Ván có người ù', 'full', score)}${line('Xếp hạng cuối ván', 'rank', score)}${line('Tổng', 'total', score)}</tbody></table>
    <p class="fine">Máy không biết bài thật của ba nhà, chỉ đoán từ những lá đã lộ, và coi như họ đánh ở mức Cao thủ. Chênh lệch có thể lệch khoảng ${decimal(2 * err, 1)} điểm.</p>`
}

// Những điều thấy được ngay trên bàn về một nước đi
function facts(v, a) {
  if (a.type === 'eat') return ['Được điểm ngay và chắc chắn có một phỏm, không lo móm.', 'Lá đã ăn phải giữ trong phỏm, không đánh ra được.']
  if (a.type === 'draw') return ['Giữ nguyên bài, lấy thêm một lá chưa biết.']
  const { waits, feeds, inMeld, late } = prospects(v, a.card), out = []
  const mates = [...new Set(waits.map(w => w.mate))].map(label).join(', ')
  if (inMeld) out.push('Đang nằm trong phỏm, đánh ra là phá hoặc làm nhỏ phỏm.')
  else if (late) out.push('Sắp hết ván, không còn lượt để ghép lá này thành phỏm.')
  else out.push(waits.length ? `Đánh đi là mất ${waits.length} cửa ghép phỏm: chờ ${waits.map(w => label(w.need)).join(', ')} (đi với ${mates}).` : 'Không còn cửa ghép phỏm với lá nào trên tay.')
  if (v.stock.length) out.push(feeds ? `Còn ${feeds} cặp bài chưa lộ có thể giúp nhà dưới ăn lá này.` : 'Nhà dưới không thể ăn lá này.')
  out.push(`Bớt ${rank(a.card)} điểm rác.`)
  return out
}

function stepBack() {
  speech = {}
  moods = {}
  clearVerdict()
  Object.assign(app, undo.pop())
  selected = fresh = null
  tip = ''
  moves++
  save()
  run()
}

async function suggest() {
  const { s } = app, at = moves
  tip = 'Đang nghĩ…'
  render()
  const { arms, pick } = await rating()
  if (at !== moves) return
  const a = arms[pick].action
  if (a.card !== undefined) selected = a.card
  tip = advice(s, a)
  render()
}

function advice(s, a) {
  if (a.type === 'eat') return `Nên ăn ${label(s.last.card)}.`
  if (a.type === 'draw') return canEat(s) ? 'Nên bốc, đừng ăn lá này.' : 'Không ăn được, bốc thôi.'
  if (a.type === 'lay') return 'Hạ bài thôi.'
  if (a.type === 'send') return `Nên gửi ${label(a.card)}, bớt ${rank(a.card)} điểm rác.`
  const why = hasLaid(s, 0) ? `bớt ${rank(a.card)} điểm rác`
    : isolated(s, a.card) ? 'lá này không còn cửa ghép với lá nào trên tay'
    : 'thử nhiều thế bài thì bỏ lá này lợi nhất'
  return `Nên đánh ${label(a.card)}: ${why}.`
}

function deal(dealer) {
  resetTable()
  app.s = newGame(dealer)
  if (app.sound) playSound('deal')
  app.msg = `${NAMES[dealer]} đi trước`
  save()
  run()
}

// ---- Vẽ ----
const cardFace = c => `<i>${RANKS[rank(c) - 1]}</i><u>${SUITS[suit(c)]}&#xFE0E;</u>`
const spoken = c => `${RANKS[rank(c) - 1]} ${SPOKEN[suit(c)]}`
const color = c => suit(c) > 1 ? 'red' : ''
const small = (c, cls = '') => `<span class="card ${color(c)} ${cls}" data-c="${c}" role="img" aria-label="${spoken(c)}">${cardFace(c)}</span>`
const row = (cards, cls = '', mark = () => '') => cards.length ? `<div class="row ${cls}">${cards.map(c => small(c, mark(c))).join('')}</div>` : ''

function seat(i) {
  const { s } = app
  const total = practice() ? s.money[i] : totals()[i] + (s.phase === 'end' ? 0 : s.money[i])
  const mom = hasLaid(s, i) && !s.table[i].length
  return `<section class="seat p${i} ${s.turn === i && s.phase !== 'end' ? 'turn' : ''}" aria-label="${NAMES[i]}">
    <div class="who" data-seat="${i}">${avatar(i)}<div><b>${NAMES[i]}</b> ${i ? `<div class="count">${signed(total)} · ${mom ? 'móm ' : ''}${s.hands[i].length} lá</div>` : `<span>${signed(total)}</span>`}</div>${speech[i] ? `<q class="say">${speech[i]}</q>` : ''}</div>
    <div class="piles">
      ${i ? row(s.eaten[i], '', () => 'ate') : ''}
      ${s.table[i].map(m => row(m, 'meld')).join('')}
      ${row(s.discards[i], 'waste', c => s.last?.card === c && s.phase === 'draw' ? 'last' : '')}
    </div></section>`
}

function handHtml() {
  const { s } = app
  const b = best(s.hands[0], s.eaten[0])
  const key = app.bySuit ? c => suit(c) * 13 + rank(c) : c => c
  const groups = [...b.melds.map(m => [...m].sort((x, y) => x - y)), [...b.trash].sort((x, y) => key(x) - key(y))]
  return groups.map((g, gi) => g.map((c, i) => {
    const eaten = s.eaten[0].includes(c)
    const cls = [color(c), gi < b.melds.length ? 'in' : '', eaten ? 'ate' : '', c === fresh ? 'fresh' : ''].join(' ')
    const note = (eaten ? ', đã ăn' : gi < b.melds.length ? ', trong phỏm' : '') + (c === fresh ? ', mới lấy' : '')
    return `<div class="slot ${gi && !i ? 'gap' : ''}"><button class="card ${cls}" data-c="${c}" data-pick="${c}" aria-pressed="${c === selected}" aria-label="${spoken(c)}${note}">${cardFace(c)}</button></div>`
  }).join('')).join('')
}

function actionsHtml() {
  const { s } = app
  const sort = `<button class="sort" data-do="sort" aria-label="Xếp bài lẻ theo ${app.bySuit ? 'số' : 'chất'}">Xếp</button>`
  if (s.phase === 'end') return `<button class="main" data-do="end">Xem kết quả</button>`
  if (s.turn !== 0) return sort
  if (s.phase === 'draw') return `${sort}<button data-do="draw">Bốc</button>${canEat(s) ? `<button class="main" data-do="eat">Ăn ${label(s.last.card)}</button>` : ''}`
  if (s.phase === 'lay') return `${sort}<button class="main" data-do="lay">Hạ bài</button>`
  const sendable = s.hands[0].some(c => canSend(s, c))
  return `${sort}${sendable ? `<button data-do="send" ${selected !== null && canSend(s, selected) ? '' : 'disabled'}>Gửi</button>` : ''}
    <button class="main" data-do="discard" ${selected !== null && canDiscard(s, selected) ? '' : 'disabled'}>Đánh</button>`
}

function hint() {
  const { s } = app
  if (s.turn !== 0 || s.phase === 'end') return ''
  if (s.phase === 'draw') return canEat(s) ? 'Bạn ăn được lá này, hoặc bốc.' : 'Tới lượt bạn bốc.'
  if (s.phase === 'lay') return 'Lượt cuối: hạ bài.'
  if (selected !== null && !canDiscard(s, selected)) return 'Lá này thuộc phỏm có lá đã ăn, không đánh được.'
  const send = s.hands[0].filter(c => canSend(s, c))
  if (send.length) return `Gửi được ${send.map(label).join(', ')}.`
  return 'Chọn một lá để đánh, hoặc hất lá đó lên.'
}

function render() {
  const { s } = app
  const rects = new Map([...document.querySelectorAll('body > :not(dialog, #home) [data-c]')].map(e => [e.dataset.c, e.getBoundingClientRect()]))
  const focus = document.activeElement?.dataset ?? {}
  $('game').innerHTML = `
    <div class="bar">${app.drill ? '<button data-do="book">‹ Cẩm nang</button>' : '<button data-do="menu">Menu</button>'}${practice() ? `<span>
      <button data-do="undo" ${undo.length ? '' : 'disabled'}>Đi lại</button>
      <button data-do="hint" ${s.turn === 0 && s.phase !== 'end' ? '' : 'disabled'}>Gợi ý</button></span>` : ''}</div>
    ${seat(2)}${seat(3)}
    <div class="mid"><button class="stock" data-do="draw" aria-label="Bốc bài, nọc còn ${s.stock.length} lá" ${s.turn === 0 && s.phase === 'draw' ? '' : 'disabled'}>${s.stock.length}</button><small>Nọc</small></div>
    ${seat(1)}${seat(0)}`
  $('hand').innerHTML = handHtml()
  raise(raised)
  $('actions').innerHTML = actionsHtml()
  const text = [app.msg && app.msg + '.', tip || hint()].filter(Boolean).join(' ')
  if ($('status').textContent !== text) $('status').textContent = text
  if (focus.pick) document.querySelector(`[data-pick="${focus.pick}"]`)?.focus()
  else if (focus.do) document.querySelector(`#actions [data-do="${focus.do}"], .bar [data-do="${focus.do}"], #grade [data-do="${focus.do}"]`)?.focus()
  $('grade').innerHTML = verdictHtml()
  if (practice() && s.turn === 0 && s.phase !== 'end') rating() // tính sẵn lúc bạn còn đang nghĩ
  if (rects.size) slide(rects)
  for (const i of changed.splice(0)) document.querySelector(`.p${i} .face`)?.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' })
  clearTimeout(slowTimer)
  if (s.turn === 0 && s.phase !== 'end') slowTimer = setTimeout(() => {
    if (document.querySelector('dialog[open]')) return
    const seat = 1 + Math.floor(Math.random() * 3)
    say(seat, 'slow')
    feel(seat, 'slow')
    render()
  }, 25000)
}

// Lá bài trượt từ chỗ cũ sang chỗ mới; lá mới xuất hiện thì đi từ nọc hoặc từ người đánh ra nó
function slide(rects) {
  if (calmMotion()) return
  for (const el of document.querySelectorAll('body > :not(dialog, #home) [data-c]')) {
    const from = rects.get(el.dataset.c) ??
      (el.dataset.pick ? document.querySelector('.stock') : el.closest('.seat').querySelector('.who')).getBoundingClientRect()
    const to = el.getBoundingClientRect()
    const dx = from.left - to.left, dy = from.top - to.top
    if (Math.abs(dx) + Math.abs(dy) < 2) continue
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${Math.min(from.width / to.width, 2)})`, transformOrigin: '0 0', zIndex: 9 }, { transform: 'none', transformOrigin: '0 0', zIndex: 9 }],
      { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' })
  }
}

function showEnd() {
  const { s } = app, r = s.result
  const order = r.ranking ?? [r.winner, ...[0, 1, 2, 3].filter(i => i !== r.winner)]
  const place = (i, k) => {
    if (r.type === 'u') return i === r.winner ? 'Ù' : i === r.blamed ? 'Đền cả làng' : ''
    return (r.mom.includes(i) ? 'Móm' : ['Nhất', 'Nhì', 'Ba', 'Bét'][k]) + `, ${points(s.hands[i])} điểm rác`
  }
  $('end').innerHTML = `<form method="dialog">
    <h2>${NAMES[r.winner]} ${r.type === 'u' ? 'ù!' : 'về nhất'}</h2>
    ${verdict ? `<p>${verdictHtml()}</p>` : ''}
    <div>${order.map((i, k) => `<div class="score">${avatar(i)}<div><b>${NAMES[i]}</b> ${place(i, k)}${speech[i] ? `<br><q>${speech[i]}</q>` : ''}</div><strong>${signed(s.money[i])}</strong>
      <div class="piles">${s.table[i].map(m => row(m)).join('')}${row([...s.hands[i]].sort((a, b) => a - b))}</div></div>`).join('')}</div>
    <button class="main" value="next">${app.drill ? 'Thử lại thế bài này' : 'Ván mới'}</button>
    ${undo.length ? '<button value="undo">Đi lại nước cuối</button>' : ''}
    ${app.drill ? '<button value="book">‹ Cẩm nang</button>' : '<button value="menu">Đổi trình độ máy</button>'}</form>`
  if (!$('end').open) $('end').showModal()
}

const atHome = () => document.body.classList.contains('home')
const INTRO = $('intro').textContent

function showQuip() {
  quip = app.jokes ? joke(app.told) : null
  save()
  $('intro').textContent = quip?.text ?? INTRO
}

function showHome() {
  speech = {}
  moods = {}
  $('cutin').click()
  clearTimeout(slowTimer)
  round++ // dừng máy đang đánh; bấm chơi tiếp thì chạy lại
  moves++
  document.body.classList.add('home')
  showQuip()
  const here = app.s && app.s.phase !== 'end', there = app.parked.s && app.parked.s.phase !== 'end'
  $('play-note').textContent = (practice() ? there : here) ? 'Đang dở một ván' : ''
  $('practice-note').textContent = (practice() ? here : there) ? 'Đang dở một ván' : ''
}

function paint() {
  document.documentElement.dataset.theme = app.theme
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--edge').trim()
  for (const box of document.querySelectorAll('.themes')) for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.theme === app.theme)
}
// Cánh hoa rơi, chỉ hiện ở mặt bàn anh đào; độ trễ âm để vừa mở đã có hoa khắp màn hình
$('petals').innerHTML = Array.from({ length: 14 }, () => {
  const n = (from, to) => from + Math.random() * (to - from), time = n(9, 17)
  return `<i style="left:${n(-5, 95)}%;--size:${n(9, 17)}px;--sway:${n(-70, 90)}px;animation-duration:${time}s;animation-delay:${-n(0, time)}s"></i>`
}).join('')

for (const box of document.querySelectorAll('.themes')) {
  box.innerHTML = Object.entries(THEMES).map(([id, name]) => `<button type="button" data-theme="${id}"><span>${name}</span></button>`).join('')
}

function switchMode(mode) {
  if (mode === app.mode) return
  const { s, levels, msg } = app
  Object.assign(app, app.parked, { mode, parked: { s, levels, msg } })
  clearVerdict()
  undo = []
  tip = ''
  selected = fresh = null
  save()
}

function showMenu() {
  const live = app.s && app.s.phase !== 'end'
  $('players').innerHTML = app.levels.map((level, i) => `<div class="player">${face(i + 1)}<b>${NAMES[i + 1]}</b><output>${ICONS[level]} ${LEVELS[level]}</output>
    <div class="slider">${LEVELS.map(() => '<i></i>').join('')}<input type="range" name="p${i + 1}" min="0" max="${LEVELS.length - 1}" value="${level}" aria-label="Trình độ của ${NAMES[i + 1]}" aria-valuetext="${LEVELS[level]}"></div></div>`).join('')
  $('mode-name').textContent = practice() ? 'Luyện tập' : 'Chơi với máy'
  $('mode-help').textContent = practice() ? 'Chấm từng nước bạn đi. Có Gợi ý và Đi lại, không cộng điểm.' : ''
  $('start').textContent = live ? 'Bỏ ván này, chơi mới' : 'Chia bài'
  $('resume').hidden = !live
  $('start').classList.toggle('main', !live)
  $('menu').returnValue = ''
  if (!$('menu').open) $('menu').showModal()
}

// ---- Sự kiện ----
document.addEventListener('keydown', () => document.documentElement.classList.add('keys'), true)
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true)
let greeted = false
document.addEventListener('click', async e => {
  if (!app.sound || greeted || !e.isTrusted) return // showHome() cũng tự gọi click()
  greeted = true // trình duyệt chặn tiếng trước cú chạm đầu tiên, nên chào ở cú chạm đó
  unlockSpeech()
  await unlock()
  if (app.sound && app.jokes && quip && atHome()) tellJoke(quip, 'theme')
})
document.addEventListener('click', e => {
  if (app.sound) unlock()
  const t = e.target.closest('[data-do], [data-pick], [data-mode], [data-drill], button[data-theme]')
  if (!t || t.disabled) return
  if (t.dataset.theme) { app.theme = t.dataset.theme; save(); return paint() }
  if (t.dataset.drill) return startDrill(t.dataset.drill)
  if (t.dataset.mode) { switchMode(t.dataset.mode); return showMenu() }
  if (t.dataset.pick) {
    const c = +t.dataset.pick
    selected = selected === c ? null : c
    return render()
  }
  const type = t.dataset.do
  if (type === 'menu') return showMenu()
  if (type === 'book') return openBook()
  if (type === 'end') return showEnd()
  if (type === 'undo') return stepBack()
  if (type === 'hint') return suggest()
  if (type === 'why') return explain()
  if (type === 'sort') { app.bySuit = !app.bySuit; save(); return render() }
  human(type === 'send' || type === 'discard' ? { type, card: selected } : { type })
})

// ---- Lướt và hất bài ----
// Lá dưới ngón tay (hoặc chuột) nhô lên; giữ rồi hất lên thì đánh, kéo trở xuống thì thôi.
// Nhớ số của lá chứ không nhớ phần tử, vì render() vẽ lại cả tay bài.
let raised = null, grip = null, swiped = false
const cardEl = c => document.querySelector(`#hand [data-pick="${c}"]`)

function raise(c) {
  raised = c
  for (const el of document.querySelectorAll('#hand .card')) el.classList.toggle('lift', +el.dataset.pick === c)
}

// Dò theo cột chứ không theo phần tử dưới tay, để lá nhô lên không tự tuột khỏi chuột
function cardAt(x) {
  const slots = [...document.querySelectorAll('#hand .slot')]
  if (!slots.length || x < slots[0].getBoundingClientRect().left || x > slots.at(-1).getBoundingClientRect().right) return null
  return +slots.findLast(el => el.getBoundingClientRect().left <= x).firstChild.dataset.pick
}

const canThrow = () => app.s?.turn === 0 && app.s.phase === 'play'

document.addEventListener('pointerdown', e => {
  swiped = false
  if (!e.isPrimary || e.button || !e.target.closest('#hand')) return
  raise(cardAt(e.clientX))
  if (raised !== null) grip = { id: e.pointerId, x: e.clientX, y: e.clientY, lastY: e.clientY, at: e.timeStamp, speed: 0, up: false }
})

document.addEventListener('pointermove', e => {
  if (!grip) { // chuột lướt qua, chưa bấm
    if (e.pointerType === 'mouse') {
      const c = e.target.closest?.('#hand') ? cardAt(e.clientX) : null
      if (c !== raised) raise(c)
    }
    return
  }
  if (e.pointerId === grip.id) follow(e)
})

function follow(e) {
  if (e.timeStamp > grip.at) grip.speed = (grip.lastY - e.clientY) / (e.timeStamp - grip.at)
  grip.lastY = e.clientY
  grip.at = e.timeStamp
  if (!grip.up) {
    // xét hướng lên trước, để hất chéo không bị coi là lướt sang lá bên
    const rise = grip.y - e.clientY
    if (canThrow() && rise > 18 && rise > Math.abs(e.clientX - grip.x) * 0.6) grip.up = swiped = true
    else {
      const c = cardAt(e.clientX)
      if (c === null || c === raised) return
      raise(c)
      swiped = true
      return void Object.assign(grip, { x: e.clientX, y: e.clientY })
    }
  }
  const el = cardEl(raised)
  if (!el) return
  el.classList.add('drag')
  el.style.translate = `${e.clientX - grip.x}px ${Math.min(0, e.clientY - grip.y) - 16}px`
}

function letGo(e) {
  if (e.pointerId !== grip?.id) return
  if (e.type === 'pointerup' && e.clientY !== grip.lastY) follow(e) // hất quá nhanh thì chỉ có sự kiện buông tay
  const { up, y, at, speed } = grip, c = raised, rise = y - e.clientY
  grip = null
  if (e.pointerType !== 'mouse') raise(null)
  if (e.type === 'pointercancel' || !swiped) { cardEl(c)?.style.removeProperty('translate'); return cardEl(c)?.classList.remove('drag') }
  // hất nhanh thì chỉ cần một đoạn ngắn, kéo chậm thì phải đưa hẳn lá ra khỏi tay bài
  const thrown = up && canThrow() && (rise > 80 || rise > 25 && speed > 0.5 && e.timeStamp - at < 80)
  if (thrown && canDiscard(app.s, c)) return human({ type: 'discard', card: c })
  if (!up || thrown) selected = c // lướt rồi buông thì chọn lá đó; lá không được đánh thì dòng nhắc nói lý do
  render()
}
document.addEventListener('pointerup', letGo)
document.addEventListener('pointercancel', letGo)
// Cú click đi kèm sau khi lướt hoặc hất không được tính là bấm chọn lá
document.addEventListener('click', e => { if (swiped && e.detail) { swiped = false; e.stopPropagation() } }, true)

$('players').addEventListener('input', e => {
  const l = e.target.value
  e.target.setAttribute('aria-valuetext', LEVELS[l])
  e.target.closest('.player').querySelector('output').textContent = `${ICONS[l]} ${LEVELS[l]}`
})
$('go-home').addEventListener('click', () => $('menu').close('home'))

$('menu').addEventListener('close', () => {
  const v = $('menu').returnValue
  if (v === 'home') {
    showHome()
    return tellJoke(quip)
  }
  if (v === 'new') {
    document.body.classList.remove('home')
    app.levels = [1, 2, 3].map(i => +document.querySelector(`[name=p${i}]`).value)
    deal(Math.floor(Math.random() * 4))
  } else if (v === 'resume' && atHome()) {
    document.body.classList.remove('home')
    run()
  }
})
$('end').addEventListener('close', () => {
  const v = $('end').returnValue
  $('end').returnValue = ''
  if (v === 'next' && app.drill) startDrill(app.drill) // bài úp chia lại
  else if (v === 'book') openBook()
  else if (v === 'next') deal(app.s.result.winner) // người thắng đi trước ván sau
  else if (v === 'undo') stepBack()
  else if (v === 'menu') showMenu()
})

paint()
leaveDrill() // tải lại trang giữa lúc chơi thử
showHome()

// Có bản mới thì tự tải lại, chỉ khi đang ở sảnh và không mở bảng nào; đang chơi thì đợi tới lúc về sảnh
const sw = navigator.serviceWorker
let stale = false
const refresh = () => { if (stale && atHome() && !document.querySelector('dialog[open]')) location.reload() }
if (sw?.controller) sw.addEventListener('controllerchange', () => { stale = true; refresh() }) // lần cài đầu thì không cần
document.addEventListener('close', () => setTimeout(refresh), true) // chờ bảng xử lý xong nút vừa bấm
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return
  hush()
  greeted = false // mở lại từ nền thì chào lại bằng câu mới
  if (atHome()) showQuip()
})
document.addEventListener('visibilitychange', async () => { // iPhone giữ nguyên trang cũ khi mở lại từ nền
  if (!document.hidden) (await sw?.getRegistration())?.update().catch(() => { /* mất mạng */ })
})
$('update').addEventListener('click', async () => {
  const show = text => { $('update').textContent = text }
  show('Đang kiểm tra…')
  try {
    const reg = await sw.getRegistration()
    await reg.update()
    const next = reg.installing ?? reg.waiting
    if (!next) return show('Đã là bản mới nhất')
    show('Đang tải bản mới…')
    next.addEventListener('statechange', () => {
      if (next.state === 'activated') { stale = true; refresh() }
      if (next.state === 'redundant') show('Tải lỗi, chạm để thử lại')
    })
  } catch { show('Không kiểm tra được, chạm để thử lại') } // mất mạng, hoặc trình duyệt chặn service worker
})
sw?.register('sw.js').catch(() => { /* mở qua http: chơi được nhưng không cài được */ })
