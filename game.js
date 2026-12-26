// Luật Tá Lả. Lá bài là số 0..51: (số - 1) * 4 + chất. Mọi hàm hành động sửa trực tiếp `s` cho người đang tới lượt.
export const rank = c => (c >> 2) + 1
export const suit = c => c & 3 // 0 bích, 1 chuồn, 2 rô, 3 cơ
export const points = cards => cards.reduce((n, c) => n + rank(c), 0)

const at = new Int8Array(52)

function allMelds(hand) {
  at.fill(-1)
  hand.forEach((c, i) => { at[c] = i })
  const out = []
  for (let r = 0; r < 13; r++) {
    const g = []
    for (let k = 0; k < 4; k++) if (at[r * 4 + k] >= 0) g.push(r * 4 + k)
    if (g.length < 3) continue
    out.push(g)
    if (g.length === 4) for (const x of g) out.push(g.filter(c => c !== x))
  }
  for (const c of hand) {
    const run = [c]
    // c + 4 cùng chất, hơn một số; K + 4 >= 52 nên không nối vòng về A
    for (let n = c + 4; n < 52 && at[n] >= 0; n += 4) {
      run.push(n)
      if (run.length >= 3) out.push(run.slice())
    }
  }
  return out.map(cards => {
    let mask = 0
    for (const c of cards) mask |= 1 << at[c]
    return { cards, mask, pts: points(cards) }
  })
}

// Cách xếp phỏm ít điểm rác nhất. Mỗi lá đã ăn phải nằm trong một phỏm, mỗi phỏm chứa tối đa một lá đã ăn.
// Trả null nếu không xếp được; `full` là cách xếp thừa tối đa một lá (ù), nếu có.
export function best(hand, eaten = []) {
  let need = 0
  for (const c of eaten) need |= 1 << hand.indexOf(c)
  const one = m => (m & (m - 1)) === 0
  const melds = allMelds(hand).filter(m => one(m.mask & need))
  let top = -1, pick = null, full = null
  const used = []
  const walk = (from, mask, pts, count) => {
    if ((mask & need) === need) {
      if (pts > top) { top = pts; pick = used.slice() }
      if (!full && count >= hand.length - 1) full = used.slice()
    }
    for (let i = from; i < melds.length; i++) {
      const m = melds[i]
      if (m.mask & mask) continue
      used.push(m.cards)
      walk(i + 1, mask | m.mask, pts + m.pts, count + m.cards.length)
      used.pop()
    }
  }
  walk(0, 0, 0, 0)
  if (!pick) return null
  const inMeld = new Set(pick.flat())
  const trash = hand.filter(c => !inMeld.has(c))
  return { melds: pick, trash, pts: points(trash), full }
}

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const four = () => [[], [], [], []]

export function newGame(dealer = 0, rng = Math.random, deck = shuffle([...Array(52).keys()], rng)) {
  const s = {
    turn: dealer, phase: 'play', // draw -> (lay) -> play -> ... -> end
    hands: [0, 1, 2, 3].map(i => deck.slice(i * 9, i * 9 + 9)),
    stock: deck.slice(36),
    eaten: four(), // lá đã ăn, còn cầm trên tay
    ate: [0, 0, 0, 0],
    table: four(), // phỏm đã hạ
    sent: [false, false, false, false],
    discards: four(),
    tossed: [0, 0, 0, 0],
    last: null, // lá vừa đánh: { card, from }
    order: [], // thứ tự hạ bài
    pub: Array(52).fill(0), // lá cả bàn đã thấy
    money: [0, 0, 0, 0],
    result: null,
  }
  s.hands[dealer].push(s.stock.pop())
  afterTake(s)
  return s
}

const pay = (s, from, to, n) => { s.money[from] -= n; s.money[to] += n }

export const hasLaid = (s, i) => s.order.includes(i)

export function canEat(s) {
  if (s.phase !== 'draw' || !s.last) return false
  const c = s.last.card, has = x => s.hands[s.turn].includes(x)
  const quick = s.hands[s.turn].filter(x => rank(x) === rank(c)).length > 1 ||
    (has(c - 4) && (has(c - 8) || has(c + 4))) || (has(c + 4) && has(c + 8))
  return quick && !!best([...s.hands[s.turn], s.last.card], [...s.eaten[s.turn], s.last.card])
}

export function draw(s) {
  s.hands[s.turn].push(s.stock.pop())
  s.last = null
  afterTake(s)
}

// Ăn chốt (lá của người đã hạ) 4 điểm, còn lại lá thứ n giá n điểm
export const eatPrice = s => hasLaid(s, s.last.from) ? 4 : Math.min(s.ate[s.turn] + 1, 4)

export function eat(s) {
  const t = s.turn, { card, from } = s.last, price = eatPrice(s)
  s.hands[t].push(card)
  s.eaten[t].push(card)
  s.ate[t]++
  s.discards[from].pop()
  // Chuyển rác: người hạ đầu bù một lá cho người vừa bị ăn, để cuối ván ai cũng có 4 lá rác.
  const first = (t + s.stock.length) % 4
  if (first !== from && s.discards[first].length) s.discards[from].push(s.discards[first].pop())
  pay(s, from, t, price)
  s.last = null
  afterTake(s)
}

function afterTake(s) {
  const t = s.turn, b = best(s.hands[t], s.eaten[t])
  if (b.full && (!s.sent[t] || b.full.length)) return winFull(s, b.full)
  const lastRound = s.stock.length <= 3
  s.phase = lastRound && (!hasLaid(s, t) || b.melds.length) ? 'lay' : 'play'
}

function layMelds(s, melds) {
  const t = s.turn, laid = new Set(melds.flat())
  s.table[t].push(...melds.map(m => m.slice()))
  s.hands[t] = s.hands[t].filter(c => !laid.has(c))
  s.eaten[t] = []
  for (const c of laid) s.pub[c] = 1
  if (!hasLaid(s, t)) s.order.push(t)
}

export function lay(s) {
  layMelds(s, best(s.hands[s.turn], s.eaten[s.turn]).melds)
  s.phase = 'play'
}

function sendSpot(s, c) {
  for (const melds of s.table) for (const m of melds) {
    if (rank(m[0]) === rank(m[1])) { if (rank(c) === rank(m[0])) return m }
    else if (c === m[0] - 4 || c === m.at(-1) + 4) return m
  }
}

// Móm thì không được gửi; phải giữ lại một lá để đánh.
export function canSend(s, c) {
  const t = s.turn
  return s.phase === 'play' && s.table[t].length > 0 && s.hands[t].length > 1 &&
    s.hands[t].includes(c) && !!sendSpot(s, c)
}

export function send(s, c) {
  const m = sendSpot(s, c), t = s.turn
  m.push(c)
  m.sort((a, b) => a - b)
  s.hands[t] = s.hands[t].filter(x => x !== c)
  s.pub[c] = 1
  s.sent[t] = true
}

export function canDiscard(s, c) {
  const h = s.hands[s.turn], e = s.eaten[s.turn]
  return s.phase === 'play' && h.includes(c) && !e.includes(c) && (!e.length || !!best(h.filter(x => x !== c), e))
}

export function discard(s, c) {
  const t = s.turn
  s.hands[t] = s.hands[t].filter(x => x !== c)
  s.discards[t].push(c)
  s.tossed[t]++
  s.pub[c] = 1
  s.last = { card: c, from: t }
  if (!s.stock.length) return settle(s)
  s.turn = (t + 1) % 4
  s.phase = 'draw'
}

export function act(s, a) {
  ({ eat, draw, lay, send, discard })[a.type](s, a.card)
}

function winFull(s, melds) {
  const t = s.turn, prev = (t + 3) % 4
  const blamed = s.ate[t] >= 3 // nhà trên cho ăn 3 lá thì đền cả làng
  layMelds(s, melds)
  for (let i = 0; i < 4; i++) if (i !== t) pay(s, blamed ? prev : i, t, 5)
  s.phase = 'end'
  s.result = { type: 'u', winner: t, blamed: blamed ? prev : null }
}

function settle(s) {
  const mom = i => s.table[i].length === 0
  const ranking = [0, 1, 2, 3].sort((a, b) =>
    mom(a) - mom(b) ||
    (mom(a) ? 0 : points(s.hands[a]) - points(s.hands[b])) ||
    s.order.indexOf(a) - s.order.indexOf(b))
  ranking.forEach((p, i) => { if (i) pay(s, p, ranking[0], mom(p) ? 4 : i) })
  s.phase = 'end'
  s.result = { type: 'points', winner: ranking[0], ranking, mom: [0, 1, 2, 3].filter(mom) }
}
