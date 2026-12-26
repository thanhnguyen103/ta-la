import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { best, newGame, act, canEat, canSend, canDiscard, eat, lay, discard, points } from './game.js'
import { compare, decide, grade, guess, prospects, rate, view, isolated } from './ai.js'
import { JOKES, joke, line, reactions } from './talk.js'
import { MOOD, face, hand } from './faces.js'
import { TIPS, move, setup } from './book.js'
import { SOUNDS, soundsFor } from './sound.js'

// '7r' -> lá bài; chất: b bích, c chuồn, r rô, h cơ
const C = str => str.split(' ').filter(Boolean).map(x => {
  const r = { A: 1, J: 11, Q: 12, K: 13 }[x.slice(0, -1)] ?? +x.slice(0, -1)
  return (r - 1) * 4 + 'bcrh'.indexOf(x.at(-1))
})

test('xếp phỏm', () => {
  assert.equal(best(C('7b 7c 7r 8r 9r Kb 2h')).pts, 7 + 7 + 13 + 2) // 7-8-9 rô lời hơn bộ ba 7
  assert.equal(best(C('Qb Kb Ab')).melds.length, 0) // Q-K-A không phải phỏm
  assert.equal(best(C('Ab 2b 3b')).pts, 0)
  assert.ok(best(C('Ab 2b 3b 5h 5r 5c 9b 9c 9r Kh')).full)
  assert.equal(best(C('Ab 2b 3b 5h 5r 5c 9b 9c Jr Kh')).full, null)
})

test('một phỏm không chứa hai lá đã ăn', () => {
  assert.equal(best(C('5b 5c 5r'), C('5b 5c')), null)
  assert.ok(best(C('5b 6b 7b 5c 5r'), C('5b')))
})

const deal = (h0, h1, h2, h3) => {
  const hands = [h0, h1, h2, h3].map(h => C(h ?? ''))
  const used = new Set(hands.flat())
  const rest = [...Array(52).keys()].filter(c => !used.has(c))
  for (const h of hands) while (h.length < 9) h.push(rest.shift())
  return newGame(0, Math.random, [...hands.flat(), ...rest])
}

test('ăn: trả điểm, không được đánh lá đã ăn hay phá phỏm của nó', () => {
  const s = deal('7b', '7c 7r Kh Jb 9h 2b 4c 5r Qc')
  discard(s, C('7b')[0])
  assert.ok(canEat(s))
  eat(s)
  assert.deepEqual(s.money, [-1, 1, 0, 0])
  for (const c of C('7b 7c 7r')) assert.equal(canDiscard(s, c), false)
  assert.ok(canDiscard(s, C('Kh')[0]))
})

test('gửi bài: đúng chỗ, móm không được gửi', () => {
  const s = deal('5b 6b 7b 8c Kb')
  s.phase = 'lay'
  lay(s)
  s.hands[0] = C('4b 8b Kh')
  assert.ok(canSend(s, C('4b')[0]) && canSend(s, C('8b')[0]) && !canSend(s, C('Kh')[0]))
  s.table[1] = s.table[0]; s.table[0] = []
  assert.equal(canSend(s, C('4b')[0]), false)
})

// Người 0 đã hạ và vừa đánh chốt 7 bích, nọc còn 3 lá; tới lượt người 1
const chot = (hand0, table0) => {
  const s = deal(null, '7c 7r Kb Jr 9b 2c 4h 10c Qh', 'Ab 3c 6r 8b 10h Qr Kc 4b Jh', 'Ar 3h 6b 8c 10r Qb Kr 4c 2h')
  s.hands[0] = C(hand0)
  s.table[0] = table0
  s.order = [0]
  s.stock = C('5r 9h 9c') // bốc từ cuối: người 0 mà được tái thì bốc 5 rô
  Object.assign(s, { turn: 1, phase: 'draw', last: { card: C('7b')[0], from: 0 }, eaten: [[], [], [], []] })
  s.discards[0] = C('7b')
  return s
}
const turnOf = (s, take) => {
  act(s, { type: take })
  if (s.phase === 'lay') lay(s)
  discard(s, s.hands[s.turn].at(-1))
}

test('tái: bị ăn chốt thì được thêm lượt, đang móm vẫn hạ được phỏm', () => {
  const s = chot('5b 5c 9r Jb Kh 2r 8h Qc Ac', [])
  turnOf(s, 'eat')
  assert.deepEqual(s.money, [-4, 4, 0, 0])
  turnOf(s, 'draw')
  turnOf(s, 'draw')
  assert.equal(s.turn, 0)
  act(s, { type: 'draw' })
  assert.equal(s.phase, 'lay')
  lay(s)
  assert.deepEqual(s.table[0], [C('5b 5c 5r')])
  discard(s, C('Kh')[0])
  assert.equal(s.phase, 'end')
  assert.deepEqual(s.result.mom, [2, 3])
  assert.deepEqual(s.order, [0, 1, 2, 3]) // vẫn giữ thứ tự hạ ban đầu
})

test('tái: tròn bài là ù, mỗi nhà trả 5', () => {
  const s = chot('5b 5c Kh', [C('Jb Jc Jh'), C('2r 3r 4r')])
  turnOf(s, 'eat')
  turnOf(s, 'draw')
  turnOf(s, 'draw')
  act(s, { type: 'draw' })
  assert.deepEqual(s.result, { type: 'u', winner: 0, blamed: null })
  assert.deepEqual(s.money, [-4 + 15, 4 - 5, -5, -5])
})

test('không bị ăn chốt thì không có tái', () => {
  const s = chot('5b 5c 9r Jb Kh 2r 8h Qc Ac', [])
  for (let i = 0; i < 3; i++) turnOf(s, 'draw')
  assert.equal(s.phase, 'end')
  assert.ok(s.result.mom.includes(0))
})

test('máy không thấy bài người khác', () => {
  const s = newGame()
  const v = view(s, 1)
  assert.deepEqual([v.hands[0], v.hands[2], v.hands[3]], [[], [], []])
  assert.ok(v.stock.every(c => c === null))
})

test('gợi ý: nhận ra lá không còn cửa ghép', () => {
  const s = { turn: 0, hands: [C('Kb 5c 6c 9r')], pub: Array(52).fill(0) }
  assert.ok(isolated(s, C('Kb')[0]))
  assert.equal(isolated(s, C('5c')[0]), false)
  for (const c of C('4c 7c')) s.pub[c] = 1 // hai đầu đã ra hết
  assert.ok(isolated(s, C('5c')[0]))
})

test('chấm nước: chỉ chê khi thiệt quá sai số', () => {
  const d = card => ({ type: 'discard', card })
  const r = { pick: 0, arms: [{ action: d(1), mean: 0, err: 0 }, { action: d(2), mean: -0.2, err: 0.3 }, { action: d(3), mean: -0.6, err: 0.1 }, { action: d(4), mean: -2, err: 0.5 }] }
  assert.deepEqual([1, 2, 3, 4].map(c => grade(r, d(c)).mark), ['good', 'good', 'ok', 'bad'])
  assert.equal(grade({ pick: 0, arms: [{ action: { type: 'draw' }, mean: 0, err: 0 }] }, { type: 'draw' }), null)
  assert.equal(grade({ pick: 0, arms: [{ action: { type: 'send', card: 5 }, mean: 0, err: 0 }] }, d(1)).mark, 'send')
})

test('chấm nước: phá phỏm có sẵn là nước dở', () => {
  const s = deal('7b 7c 7r 8h 9h 10h Kb Qr 2c', null, null, null)
  const r = rate(view(s, 0), { playouts: 3000 }, Math.random, true)
  assert.equal(r.arms.length, 10)
  assert.equal(grade(r, { type: 'discard', card: C('7b')[0] }).mark, 'bad')
  assert.equal(grade(r, r.arms[r.pick].action).mark, 'good')
})

test('đoán bài khuất: nọc và bài đối thủ giống ván thật', () => {
  let real = 0, guessed = 0, n = 0
  for (let g = 0; g < 1500; g++) {
    const s = newGame(g % 4)
    while (s.phase !== 'end') {
      const v = view(s, s.turn)
      if (s.phase === 'play' && s.stock.length === 4) {
        const w = guess(v)
        if (w) { real += points(s.stock) / 4; guessed += points(w.stock) / 4; n++ }
      }
      act(s, decide(v, 2))
    }
  }
  assert.ok(Math.abs(real - guessed) / n < 0.8, `nọc thật ${real / n}, nọc đoán ${guessed / n}`)
})

test('giải thích: đếm đúng cửa chờ, điểm từng nguồn cộng lại bằng tổng', () => {
  const s = deal('3r 4c 5r 6b 7b 8c 10b 10h Kb', null, null, null)
  s.hands[0].push(...C('Kh'))
  for (const h of [1, 2, 3]) s.hands[h] = s.hands[h].filter(c => c !== C('Kh')[0])
  s.stock = s.stock.filter(c => c !== C('Kh')[0])
  s.phase = 'play'
  s.pub[C('2r')[0]] = s.pub[C('Qh')[0]] = 1
  const needs = c => prospects(s, C(c)[0]).waits.map(w => w.need).sort((a, b) => a - b)
  assert.deepEqual(needs('Kh'), C('Kc Kr'))
  assert.deepEqual(needs('3r'), C('4r'))
  assert.equal(prospects(s, C('Kh')[0]).feeds, 1) // chỉ còn cặp K chuồn, K rô
  for (let g = 0; g < 20; g++) { // mọi giai đoạn của ván, cả ăn lẫn đánh
    const t = newGame(g % 4)
    while (t.phase !== 'end') {
      const v = view(t, t.turn)
      const pair = t.phase === 'draw' && canEat(t) ? [{ type: 'eat' }, { type: 'draw' }]
        : t.phase === 'play' ? t.hands[t.turn].filter(c => canDiscard(t, c)).slice(0, 2).map(card => ({ type: 'discard', card })) : []
      if (pair.length === 2) {
        const r = compare(v, pair, { playouts: 40 })
        for (const x of r.sides) assert.ok(Math.abs(x.ate + x.fed + x.full + x.rank - x.total) < 1e-9)
        assert.ok(Math.abs(r.sides[0].total - r.sides[1].total - r.gap) < 1e-9)
      }
      act(t, decide(v, 2))
    }
  }
})

for (const tip of TIPS) test(`cẩm nang "${tip.title}": nước khuyên đúng là hơn`, () => {
  const s = setup(tip), good = move(tip.good), bad = move(tip.bad)
  assert.equal(s.turn, 0)
  const all = [...s.hands, s.stock, s.discards, s.table].flat(3)
  assert.equal(new Set(s.last ? [...all, s.last.card] : all).size, 52)
  if (good.type === 'send') return assert.ok(canSend(s, good.card))
  if (good.type === 'draw') assert.ok(canEat(s))
  else assert.ok(canDiscard(s, good.card) && canDiscard(s, bad.card))
  const { gap, err } = compare(view(s, 0), [good, bad], { playouts: 24000 })
  assert.ok(gap > 2 * err, `${gap} ± ${err}`)
})

test('lời thoại, âm thanh: sự kiện nào cũng có, không nói hộ người chơi', () => {
  assert.doesNotMatch(face(4, 'smug') + hand, /undefined|NaN/)
  for (let g = 0; g < 400; g++) {
    const s = newGame(g % 4)
    while (s.phase !== 'end') {
      const t = s.turn, last = s.last, a = decide(view(s, t), 1)
      act(s, a)
      for (const name of soundsFor(s, a, t)) assert.ok(SOUNDS[name], name)
      for (const [seat, event] of reactions(s, a, t, last, () => 0)) {
        assert.ok(seat >= 1 && seat <= 3)
        const first = line(event, seat)
        assert.ok(first)
        assert.match(face(seat, MOOD[event]), /^<svg/)
        assert.doesNotMatch(face(seat, MOOD[event]), /undefined|NaN/)
        assert.notEqual(line(event, seat), first)
      }
    }
  }
})

test('chơi trọn ván ở mọi mức: đủ 52 lá, tổng điểm bằng 0, mỗi người 4 lá rác', () => {
  for (const [level, games] of [[0, 1500], [1, 1500], [2, 1500], [3, 40]]) for (let g = 0; g < games; g++) {
    const s = newGame(g % 4)
    let steps = 0
    while (s.phase !== 'end') {
      const a = decide(view(s, s.turn), level, { playouts: 60 })
      if (a.type === 'discard') assert.ok(canDiscard(s, a.card))
      if (a.type === 'send') assert.ok(canSend(s, a.card))
      if (a.type === 'eat') assert.ok(canEat(s))
      act(s, a)
      const all = [s.hands, s.stock, s.discards, s.table].flat(3)
      assert.equal(all.length, 52)
      assert.equal(new Set(all).size, 52)
      assert.ok(++steps < 200)
    }
    assert.equal(points(s.money.map(m => (m - 1) * 4)), 0)
    if (s.result.type === 'points') {
      assert.deepEqual(s.discards.map(d => d.length), [4, 4, 4, 4])
      assert.equal(s.order.length, 4)
    }
  }
})

test('mức Biết chơi thắng mức Gà', () => {
  let sum = 0
  for (let g = 0; g < 1500; g++) {
    const s = newGame(g >> 2 & 3)
    while (s.phase !== 'end') act(s, decide(view(s, s.turn), s.turn === g % 4 ? 1 : 0))
    sum += s.money[g % 4]
  }
  assert.ok(sum / 1500 > 1)
})

test('câu đùa: đủ ngắn để nằm trong hai dòng ở sảnh, nói gần hết mới lặp', () => {
  for (const j of JOKES) assert.ok(j.text.length <= 58, `${j.text.length}: ${j.text}`)
  const told = [], said = Array.from({ length: 300 }, () => joke(told).text), gap = JOKES.length - 10
  said.forEach((t, i) => assert.ok(!said.slice(Math.max(0, i - gap), i).includes(t), t))
  assert.equal(new Set(said).size, JOKES.length)
  assert.ok(SOUNDS.siren && SOUNDS.theme)
})

test('số phiên bản ở sảnh khớp với sw.js', () => {
  const read = (file, re) => readFileSync(new URL(file, import.meta.url), 'utf8').match(re)?.[1]
  const shown = read('index.html', /Phiên bản (\d+)/)
  assert.ok(shown)
  assert.equal(shown, read('sw.js', /'tala-(\d+)'/))
})
