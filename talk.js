// Lời thoại của ba người chơi máy, theo ghế 1..3. Chỉ dựa vào việc cả bàn đã thấy, không để lộ bài trên tay.
const LINES = {
  eat: [ // vừa ăn
    ['😋 Cảm ơn nhà trên nha!', '😏 Đúng lá em chờ!', '🤭 Ngon quá, xin nhé!'],
    ['😌 Đúng lá bác đợi.', '🍵 Ăn cái đã, nước nôi sau.', '😄 Quý hoá quá!'],
    ['😎 Ăn luôn, khỏi nghĩ!', '🔥 Vào phom rồi đây!', '😋 Cứ thế mà phát huy nhé!'],
  ],
  eaten: [ // vừa bị ăn
    ['😤 Ơ kìa, tiếc thế!', '🙄 Biết thế giữ lại.', '😭 Mất toi điểm rồi!'],
    ['😅 Bác lỡ tay rồi.', '🤔 Hớ mất một lá.', '😮‍💨 Thôi, của đi thay người.'],
    ['😱 Trời, trúng ngay!', '😡 Ván này phải gỡ!', '🤦 Đánh thế mà cũng dính!'],
  ],
  eatLast: [ // ăn chốt
    ['🥳 Ăn chốt nhé, bốn điểm!', '😜 Chốt này thơm ghê!'],
    ['😆 Chốt hạ gọn gàng!', '😌 Lá cuối mới là lá quý.'],
    ['🔥 Ăn chốt! Đã quá!', '😎 Bốn điểm về túi!'],
  ],
  eatenLast: [
    ['😫 Trời ơi, mất chốt!', '😭 Đau quá, bốn điểm!'],
    ['😖 Già rồi còn dính chốt!', '😮‍💨 Cẩn thận thế mà vẫn mất.'],
    ['🤯 Lại còn mất chốt nữa!', '😡 Cay thế không biết!'],
  ],
  lay: [
    ['💅 Hạ này, xem đi!', '😊 Bài em xinh chưa?'],
    ['😌 Bác hạ nhé.', '🍵 Từ tốn mà chắc.'],
    ['😎 Hạ! Ai hơn nào?', '💪 Bài đây, mời cả nhà!'],
  ],
  mom: [
    ['😭 Móm rồi, huhu!', '🫠 Chẳng ra phỏm nào.'],
    ['🥲 Móm thật rồi.', '😮‍💨 Bài gì mà rời như cơm nguội.'],
    ['😵 Móm! Đen thế!', '🤬 Bài với chả bạc!'],
  ],
  send: [
    ['🤗 Gửi nhờ tí nha!', '😉 Cho em ké với.'],
    ['😄 Gửi nhờ một lá.', '🙏 Nhờ phỏm hàng xóm.'],
    ['😁 Ké phát nhé!', '📦 Gửi hàng đây!'],
  ],
  idle: [
    ['🎶', '😗 Lá này chắc an toàn…', '👀 Ai ăn không nào?', '🤔 Khó nghĩ ghê.'],
    ['🍵', '😌 Cứ từ từ.', '🧐 Để bác xem nào…', '🍃 Mát trời đánh bài thích thật.'],
    ['😤', '😎 Ván này của tôi!', '🥱 Nhanh nhanh nào!', '👊 Chơi tới luôn!'],
  ],
  slow: [ // người chơi nghĩ lâu
    ['🥱 Em chờ hơi lâu rồi nha!', '👀 Bạn ơi, tới lượt kìa!'],
    ['🍵 Cứ nghĩ kỹ, bác uống chén trà.', '😌 Không vội, không vội.'],
    ['😴 Đánh đi bạn ơi!', '⏰ Ngủ quên à?'],
  ],
  win: [
    ['🥰 Em về nhất rồi!', '💃 Hôm nay đỏ quá!'],
    ['😄 Gừng càng già càng cay!', '😌 Bác xin ván này nhé.'],
    ['🏆 Thấy chưa? Đã bảo mà!', '😎 Quá dễ!'],
  ],
  full: [ // ù
    ['🎉 Ù rồi! Trả điểm cho em nào!', '😍 Ù! Sướng quá!'],
    ['🎊 Ù! Bác xin cả làng!', '😆 Ù rồi, cả nhà ơi!'],
    ['🔥 Ù! Ù! Ù!', '🤩 Ù to! Khỏi bàn!'],
  ],
  lose: [
    ['😢 Ván sau em gỡ!', '😤 Không phục!'],
    ['🥲 Thua keo này ta bày keo khác.', '😅 Mắt kém quá rồi.'],
    ['😡 Chia lại, chia lại!', '😩 Đen như mực!'],
  ],
}

// Câu đùa ở sảnh và thỉnh thoảng trong ván, tự viết (trừ câu tục ngữ). `siren`: có tiếng còi đi trước
export const JOKES = [
  { siren: true, text: '🚨 Công an tới! À nhầm, xe kem đi ngang thôi.' },
  { siren: true, text: '🚨 Cất tiền đi! À quên, chiếu này có tiền đâu.' },
  { siren: true, text: '👮 Chơi vui thì được, ăn tiền là mời lên phường!' },
  { siren: true, text: '👮 Các anh công an dặn: đánh vui thôi, đừng ăn tiền.' },
  { siren: true, text: '🚓 Còi đâu đấy? May quá, mình chỉ chơi lấy điểm.' },
  { text: '📜 Cờ bạc là bác thằng bần. Mình chơi điểm thôi!' },
  { text: '💼 Muốn giàu thì đi làm, muốn vui thì đánh Tá Lả.' },
  { text: '🛒 Tiền chợ để đi chợ, đừng để trên chiếu bạc.' },
  { text: '😂 Thua điểm thì cười, thua tiền thì mếu.' },
  { text: '🐷 Nuôi heo đất thì có tiền, nuôi máu đỏ đen thì hết.' },
  { text: '🍜 Cuối tháng hết tiền thì ăn mì, đừng đánh bài gỡ.' },
  { text: '🏠 Nghèo mà vui, còn hơn cầm sổ đỏ ra chiếu bạc.' },
]
let lastJoke
export function joke(rng = Math.random) {
  const pool = JOKES.filter(j => j !== lastJoke)
  return lastJoke = pool[Math.floor(rng() * pool.length)]
}

const lastSaid = {}

// Một câu của ghế `seat` cho sự kiện, không lặp câu người đó vừa nói
export function line(event, seat, rng = Math.random) {
  const pool = LINES[event][seat - 1].filter(x => x !== lastSaid[seat])
  return lastSaid[seat] = pool[Math.floor(rng() * pool.length)]
}

// Ai nói gì sau một hành động: [[ghế, sự kiện]]. `a` là hành động của ghế `t`, `last` là lá nằm trên bàn trước đó,
// `s` là thế bài sau hành động. Người chơi thật (ghế 0) không bao giờ bị nói hộ.
export function reactions(s, a, t, last, rng = Math.random) {
  const out = []
  const add = (seat, event, chance) => { if (seat && rng() < chance) out.push([seat, event]) }
  if (s.phase === 'end') {
    const r = s.result, loser = r.type === 'u' ? r.blamed ?? (r.winner + 1 + Math.floor(rng() * 3)) % 4 : r.ranking[3]
    add(r.winner, r.type === 'u' ? 'full' : 'win', 1)
    if (loser !== r.winner) add(loser, 'lose', 1)
  } else if (a.type === 'eat') {
    const chot = s.order.includes(last.from) ? 'Last' : ''
    add(t, 'eat' + chot, 0.7)
    add(last.from, 'eaten' + chot, 0.7)
  } else if (a.type === 'lay') {
    if (s.table[t].length) add(t, 'lay', 0.5)
    else add(t, 'mom', 1)
  } else if (a.type === 'send') add(t, 'send', 0.4)
  else if (a.type === 'discard') add(t, 'idle', 0.12)
  return out
}
