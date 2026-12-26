import { rank, best, shuffle, canEat, canSend, canDiscard, act, hasLaid, eatPrice } from './game.js'

export const LEVELS = ['Gà', 'Biết chơi', 'Cao thủ', 'Thần bài']

// Những gì người chơi `me` được phép biết. Máy chỉ nhận bản này nên không nhìn trộm được bài.
export function view(s, me) {
  const v = structuredClone(s)
  v.me = me
  v.sizes = s.hands.map(h => h.length)
  v.hands = s.hands.map((h, i) => i === me ? h.slice() : s.eaten[i].slice())
  v.stock = Array(s.stock.length).fill(null)
  return v
}

// Số lá còn sống có thể ghép cạ (a, b) thành phỏm
function outs(a, b, dead) {
  if (a > b) [a, b] = [b, a]
  let n = 0
  if (rank(a) === rank(b)) {
    for (let c = a - (a & 3), k = 0; k < 4; k++, c++) if (c !== a && c !== b && !dead[c]) n++
  } else if (b - a === 4) {
    if (a >= 4 && !dead[a - 4]) n++
    if (b < 48 && !dead[b + 4]) n++
  } else if (b - a === 8 && !dead[a + 4]) n++
  return n
}

// Số cặp bài lạ khiến nhà dưới ăn được lá c
function danger(c, dead) {
  const live = x => x >= 0 && x < 52 && !dead[x]
  let same = 0
  for (let c0 = c - (c & 3), k = 0; k < 4; k++, c0++) if (live(c0)) same++
  return same * (same - 1) / 2 + (live(c - 8) && live(c - 4)) + (live(c - 4) && live(c + 4)) + (live(c + 4) && live(c + 8))
}

// Lá c không còn cửa ghép phỏm với lá nào khác trên tay (tính theo những lá người đang tới lượt đã thấy)
export function isolated(s, c) {
  const hand = s.hands[s.turn], dead = s.pub.slice()
  for (const x of hand) dead[x] = 1
  return hand.every(x => x === c || !outs(c, x, dead))
}

const NONE = new Uint8Array(52)

function pickDiscard(s, level, rng) {
  const t = s.turn, hand = s.hands[t]
  const b = best(hand, s.eaten[t])
  // Phỏm có thể thừa lá (4 lá), nhưng luôn còn rác vì hết rác là đã ù
  const trash = b.trash
  if (trash.length === 1) return trash[0]
  if (level === 0) return rng() < 0.5 ? trash[Math.floor(rng() * trash.length)] : trash.reduce((a, c) => c > a ? c : a)
  const smart = level >= 2
  let dead = NONE
  if (smart) {
    dead = s.pub.slice()
    for (const c of hand) dead[c] = 1
  }
  const over = hasLaid(s, t) || s.stock.length < 4 // không còn lượt để ghép thêm phỏm
  let pick, top = -Infinity
  for (const c of trash) {
    let keep = 0
    if (!over) for (const x of hand) if (x !== c) keep += outs(c, x, dead)
    const score = smart
      ? rank(c) * (over ? 1 : 0.3) - keep * 3 - (s.stock.length ? danger(c, dead) * 0.3 : 0)
      : rank(c) * 1.2 - keep
    if (score > top) { top = score; pick = c }
  }
  return pick
}

function rule(s, level, rng) {
  if (s.phase === 'lay') return { type: 'lay' }
  if (s.phase === 'draw') {
    const yes = canEat(s) && (level > 0 || rng() < 0.6)
    return { type: yes ? 'eat' : 'draw' }
  }
  if (s.table[s.turn].length && (level > 0 || rng() < 0.6)) {
    const card = s.hands[s.turn].filter(c => canSend(s, c)).sort((a, b) => b - a)[0]
    if (card !== undefined) return { type: 'send', card }
  }
  return { type: 'discard', card: pickDiscard(s, level, rng) }
}

const clone = s => ({
  ...s, hands: s.hands.map(x => x.slice()), stock: s.stock.slice(), eaten: s.eaten.map(x => x.slice()), ate: s.ate.slice(),
  table: s.table.map(ms => ms.map(m => m.slice())), sent: s.sent.slice(), discards: s.discards.map(x => x.slice()),
  tossed: s.tossed.slice(), order: s.order.slice(), pub: s.pub.slice(), money: s.money.slice(),
})

// Các cặp lá đi với c thành phỏm
function pairsFor(c) {
  const [x, y, z] = [0, 1, 2, 3].map(k => c - (c & 3) + k).filter(k => k !== c)
  const runs = [[c - 8, c - 4], [c - 4, c + 4], [c + 4, c + 8]].filter(([a, b]) => a >= 0 && b < 52)
  return [[x, y], [x, z], [y, z], ...runs]
}

// Chia thử các lá chưa thấy cho đối thủ. Ai đã đánh k lá thì được đổi k/2 lá ít cửa ghép nhất, vì bài họ đã gọn hơn bài
// ngẫu nhiên. Đổi đủ k lá, hoặc ưu tiên bỏ lá to, thì nọc đoán ra lệch hẳn so với ván thật (xem test).
export function guess(v, rng = Math.random) {
  const s = clone(v)
  const mine = new Set(v.hands[v.me])
  const deck = shuffle([...Array(52).keys()].filter(c => !v.pub[c] && !mine.has(c)), rng)
  s.hands = v.hands.map(h => h.slice())
  // Lá đối thủ đã ăn phải đi với hai lá khuất tạo thành phỏm
  for (let i = 0; i < 4; i++) if (i !== v.me) for (const e of v.eaten[i]) {
    const pair = shuffle(pairsFor(e).filter(p => p.every(c => deck.includes(c))), rng)[0]
    if (!pair) return null
    s.hands[i].push(...pair)
    for (const c of pair) deck.splice(deck.indexOf(c), 1)
  }
  for (let i = 0; i < 4; i++) if (i !== v.me) s.hands[i].push(...deck.splice(0, v.sizes[i] - s.hands[i].length))
  for (let i = 0; i < 4; i++) {
    if (i === v.me || hasLaid(v, i)) continue
    for (let k = 0; k < v.tossed[i] / 2 && deck.length; k++) {
      const hand = [...s.hands[i], deck.shift()]
      const b = best(hand, s.eaten[i])
      if (b.full) { deck.push(hand.pop()); continue } // đã ù thì ván kết thúc rồi
      const keep = c => hand.reduce((n, x) => n + (x === c ? 0 : outs(c, x, v.pub)), rng() / 2)
      const c = b.trash.map(c => [keep(c), c]).reduce((x, y) => y[0] < x[0] ? y : x)[1]
      s.hands[i] = hand.filter(x => x !== c)
      deck.push(c)
    }
  }
  s.stock = shuffle(deck, rng)
  return s
}

// Thần bài: chia thử nhiều ván có thể xảy ra, đánh tiếp tới hết ván, xem mỗi nước lời bao nhiêu.
// Trả { arms: [{ action, mean, err }], pick }; mean là điểm hơn kém so với nước của mức Cao thủ, pick là nước nên đi.
// `all`: xét cả những lá đánh ra sẽ phá phỏm (để chấm nước của người chơi).
export function rate(v, budget = BUDGET, rng = Math.random, all = false) {
  const plain = rule(v, 2, rng)
  let options = [plain]
  if (v.phase === 'draw' && canEat(v)) options = [{ type: 'eat' }, { type: 'draw' }]
  else if (plain.type === 'discard') {
    const cards = all ? v.hands[v.me].filter(c => canDiscard(v, c)) : best(v.hands[v.me], v.eaten[v.me]).trash
    options.push(...cards.filter(c => c !== plain.card).map(card => ({ type: 'discard', card })))
  }
  // So từng nước với nước của mức Cao thủ (options[0]) trên cùng các ván thử; bỏ dần nước kém rõ rệt.
  // Chỉ đổi nước khi hơn chắc chắn (trừ đi sai số), để nhiễu không làm máy đánh dở đi.
  const arms = options.map(action => ({ action, sum: 0, sq: 0, n: 0 }))
  const floor = a => a.sum / a.n - error(a), roof = a => a.sum / a.n + error(a)
  const error = a => Math.sqrt(Math.max(a.sq / a.n - (a.sum / a.n) ** 2, 0) / a.n)
  let live = arms, left = budget.playouts ?? Infinity
  const start = performance.now()
  for (let tries = 1; left > 0 && live.length > 1 && performance.now() - start < (budget.ms ?? Infinity); tries++) {
    const world = guess(v, rng)
    if (!world) continue // chọn cặp bị kẹt, chia lại
    let base
    for (const arm of live) {
      const s = clone(world)
      act(s, arm.action)
      while (s.phase !== 'end') act(s, rule(s, 2, rng))
      base ??= s.money[v.me]
      const d = s.money[v.me] - base
      arm.sum += d; arm.sq += d * d; arm.n++
      left--
    }
    if (tries % 25 === 0) {
      const bar = Math.max(...live.map(a => a.n ? floor(a) : 0))
      live = live.filter((a, i) => i === 0 || roof(a) + error(a) >= bar)
    }
  }
  const done = arms.map(a => a.n ? { action: a.action, mean: a.sum / a.n, err: error(a) } : { action: a.action, mean: 0, err: 0 })
  return { arms: done, pick: done.reduce((x, a, i) => a.mean - a.err > done[x].mean - done[x].err ? i : x, 0) }
}

// Lá c trên tay còn chờ những lá nào (need, đi cùng lá `mate`), và nhà dưới có mấy cặp khuất ăn được nó
export function prospects(s, c) {
  const hand = s.hands[s.turn], live = x => !s.pub[x] && !hand.includes(x)
  const waits = new Map()
  for (const [a, b] of pairsFor(c)) for (const [mate, need] of [[a, b], [b, a]]) {
    if (hand.includes(mate) && live(need)) waits.set(need, mate)
  }
  return {
    waits: [...waits].map(([need, mate]) => ({ need, mate })),
    feeds: pairsFor(c).filter(p => p.every(live)).length,
    inMeld: best(hand, s.eaten[s.turn]).melds.flat().includes(c),
    late: hasLaid(s, s.turn) || s.stock.length < 4, // không còn lượt để ghép thêm
  }
}

// So kỹ hai nước trên cùng các ván thử, tách điểm theo nguồn để giải thích.
// sides[i]: trung bình mỗi ván; ate + fed + full + rank = total. gap = total của nước đầu trừ nước sau.
export function compare(v, actions, budget = { ms: 1000, playouts: 16000 }, rng = Math.random) {
  const me = v.me, sides = actions.map(() => ({ ate: 0, fed: 0, full: 0, rank: 0, total: 0, mom: 0, first: 0, won: 0 }))
  let n = 0, sum = 0, sq = 0
  const start = performance.now()
  while (n * 2 < budget.playouts && performance.now() - start < (budget.ms ?? Infinity)) {
    const world = guess(v, rng)
    if (!world) continue
    const got = actions.map((first, i) => {
      const s = clone(world), side = sides[i], before = s.money[me]
      let eats = 0
      for (let a = first; ; a = rule(s, 2, rng)) {
        if (a.type === 'eat') {
          const price = eatPrice(s)
          if (s.turn === me) { side.ate += price; eats += price }
          if (s.last.from === me) { side.fed -= price; eats -= price }
        }
        act(s, a)
        if (s.phase === 'end') break
      }
      const total = s.money[me] - before, u = s.result.type === 'u'
      side[u ? 'full' : 'rank'] += total - eats
      side.total += total
      if (s.result.winner === me) side[u ? 'won' : 'first']++
      if (s.result.mom?.includes(me)) side.mom++
      return total
    })
    const d = got[0] - got[1]
    n++; sum += d; sq += d * d
  }
  for (const side of sides) for (const k in side) side[k] /= n
  return { n, sides, gap: sum / n, err: Math.sqrt(Math.max(sq / n - (sum / n) ** 2, 0) / n) }
}

// Chấm nước `action` theo kết quả của rate(). Chỉ chê khi khoảng thiệt vượt sai số; null nếu không có gì để chọn.
export function grade({ arms, pick }, action) {
  const top = arms[pick]
  if (top.action.type === 'send' && action.type === 'discard') return { mark: 'send', best: top.action }
  if (arms.length < 2) return null
  const mine = arms.find(a => a.action.type === action.type && a.action.card === action.card)
  if (!mine) return null
  const gap = top.mean - mine.mean
  if (gap <= top.err + mine.err) return { mark: 'good' }
  return { mark: gap < 1 ? 'ok' : 'bad', best: top.action, gap }
}

const BUDGET = { ms: 600, playouts: 20000 }

export function decide(v, level, budget = BUDGET, rng = Math.random) {
  if (level < 3) return rule(v, level, rng)
  const { arms, pick } = rate(v, budget, rng)
  return arms[pick].action
}

// pair: so kỹ hai nước. level = null: chấm mọi nước thay vì chọn một nước
export const answer = ({ view, level, pair }) => pair ? compare(view, pair) : level === null ? rate(view, BUDGET, Math.random, true) : decide(view, level)

// Khi chạy trong Web Worker
if (typeof WorkerGlobalScope !== 'undefined') {
  onmessage = ({ data }) => postMessage({ id: data.id, reply: answer(data) })
}
