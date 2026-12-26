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
  { siren: true, text: '🚨 Tất cả ngồi yên! Ai vừa đánh lá đó, đánh lại coi!' },
  { siren: true, text: '👮 Alo, phường đây! Cho hỏi còn thiếu chân không?' },
  { siren: true, text: '🚓 Đừng chạy! Chơi điểm thôi mà, chạy làm gì.' },
  { siren: true, text: '🚨 Kiểm tra hành chính! Ai giấu phỏm thì khai ra.' },
  { siren: true, text: '👮 Khai mau! Lá chốt đó ai xúi anh đánh?' },
  { siren: true, text: '📞 Mày mà ham chơi, tao báo công an!' },
  { siren: true, text: '📞 Mày ăn thêm lá nữa là tao báo công an!' },
  { siren: true, text: '📞 Mày mà ù ván này, tao gọi công an liền!' },
  { siren: true, text: '😤 Cơm chưa nấu mà ngồi đánh bài, tao báo phường!' },
  { siren: true, text: '😅 Tao báo công an rồi! Mà các anh bảo cho chơi ké.' },
  { text: '📜 Cờ bạc là bác thằng bần. Mình chơi điểm thôi!' },
  { text: '💼 Muốn giàu thì đi làm, muốn vui thì đánh Tá Lả.' },
  { text: '🛒 Tiền chợ để đi chợ, đừng để trên chiếu bạc.' },
  { text: '😂 Thua điểm thì cười, thua tiền thì mếu.' },
  { text: '🐷 Nuôi heo đất thì có tiền, nuôi máu đỏ đen thì hết.' },
  { text: '🍜 Cuối tháng hết tiền thì ăn mì, đừng đánh bài gỡ.' },
  { text: '🏠 Nghèo mà vui, còn hơn cầm sổ đỏ ra chiếu bạc.' },
  { text: '💸 Tiền lương vừa về, đừng cho nó đi luôn.' },
  { text: '🛵 Xe còn trả góp thì đừng mang đi cầm.' },
  { text: '🍚 Thắng bạc ăn một bữa, thua bạc nhịn cả tháng.' },
  { text: '🧧 Lì xì để mua sách, đừng để thành tiền gỡ.' },
  { text: '👵 Mẹ dặn rồi: móm thì được, nợ thì không.' },
  { text: '☕ Bớt một ván bạc, thêm trăm ly trà đá.' },
  { text: '📱 Vay nóng thì bỏng tay, chơi điểm thì mát ruột.' },
  { text: '💼 Dạo này công việc sao rồi? Sếp còn hiền không?' },
  { text: '🤫 Đang giờ làm hả? Yên tâm, bác không mách sếp đâu.' },
  { text: '📅 Việc hôm nay xong chưa? Chưa thì đánh nốt ván này.' },
  { text: '💰 Năm nay có thưởng Tết không, hay thưởng lời khen?' },
  { text: '💪 Dạo này khoẻ không? Lưng còn thẳng không đấy?' },
  { text: '💧 Uống nước chưa? Đánh bài cũng phải giữ thận nhé.' },
  { text: '😴 Đêm qua ngủ mấy tiếng? Mắt thâm như quân bích rồi.' },
  { text: '🧘 Ngồi lâu rồi đấy, đứng dậy vươn vai cái đi.' },
  { text: '🐔 Con gà nhà bác biết đánh Tá Lả, mà toàn đòi ăn.' },
  { text: '🐟 Hỏi con cá sao không đánh bài. Nó bảo sợ bị câu.' },
  { text: '🤔 Bác tính hết cả rồi, chỉ là tính sai thôi.' },
  { text: '👓 Bác tìm kính nãy giờ, hoá ra đang đeo.' },
  { text: '🍌 Ăn chuối không? Bác hỏi thế thôi chứ hết rồi.' },
  { text: '🌧️ Trời mưa thế này, ở nhà đánh bài là đúng bài.' },
  { text: '☀️ Nắng quá, ra đường chỉ có cháy. Vào đây cho mát!' },
  { text: '❄️ Trời lạnh rồi, có ai để ôm chưa hay ôm bài?' },
  { text: '💘 Bao giờ cưới? Thôi, đánh bài đi, bác không hỏi nữa.' },
  { text: '💔 Người yêu bỏ thì buồn, bỏ sót phỏm còn buồn hơn.' },
  { text: '🌹 Đỏ bạc thì đen tình. Thua hoài mà vẫn ế là sao?' },
  { text: '📱 Người yêu nhắn kìa! À không, tin khuyến mãi thôi.' },
  { text: '👩 Vợ gọi thì về ngay, đừng để vợ gọi lần hai.' },
  { text: '🧹 Rửa bát chưa mà ngồi đây? Bác hỏi hộ vợ đấy.' },
  { text: '👶 Con ngủ rồi hả? Đánh khẽ thôi, nó dậy là hết ván.' },
  { text: '🍲 Cơm nước gì chưa? Bác thì mới ăn, đừng mời.' },
  { text: '🍺 Uống bia thì đừng lái xe, đánh bài thì được.' },
  { text: '🥚 Trứng rán cần mỡ, bắp cần bơ, đánh bài cần đỏ.' },
  { text: '🍉 Dưa hấu bổ ra mới biết, bài bốc lên mới hay.' },
  { text: '🌶️ Bài hôm nay cay thế, ai bỏ ớt vào à?' },
  { text: '⚽ Đội bác hôm qua thua. Hôm nay bác gỡ ở đây.' },
  { text: '🎣 Đi câu cả buổi không có cá, về đây câu lá vậy.' },
  { text: '🐶 Con chó nhìn bài bác xong nó thở dài.' },
  { text: '🐱 Con mèo nằm lên bài rồi, ván này tính sao đây?' },
  { text: '🐢 Đánh nhanh lên, con rùa nó về tới nhà rồi kìa!' },
  { text: '🦆 Một con vịt xoè ra hai cái cánh, còn bác xoè bài.' },
  { text: '🐌 Ốc sên cũng về đích, bài rác rồi cũng thành phỏm.' },
  { text: '📶 Mạng yếu à? Không sao, game này không cần mạng.' },
  { text: '🔋 Pin còn bao nhiêu? Dưới mười là đi sạc ngay nhé.' },
  { text: '🪞 Hôm nay trông tươi thế! Trúng số à?' },
  { text: '💇 Cắt tóc mới hả? Bác đoán bừa thôi.' },
  { text: '🎤 Bác hát cho nghe nhé? Thôi, hàng xóm còn ngủ.' },
  { text: '🏋️ Tập thể dục chưa? Bốc bài không tính đâu nhé.' },
  { text: '🏍️ Đi đường nhớ đội mũ, đánh bài nhớ giữ phỏm.' },
  { text: '📚 Học bài chưa? Bác nói bài vở, không phải bài này.' },
  { text: '🗓️ Mai thứ mấy nhỉ? Thứ mấy cũng đánh được.' },
  { text: '🧦 Tất còn thiếu một chiếc, bài thì thiếu một lá.' },
  { text: '🔮 Bác bói rồi: hôm nay bạn sẽ cầm chín lá bài.' },
  { text: '🎲 Xui ba ván thôi, ván thứ tư xui tiếp là quen.' },
  { text: '🃏 Bài đẹp không bằng nết đẹp, nhưng bài đẹp thì thắng.' },
  { text: '🧠 Đánh bằng đầu nhé, đừng đánh bằng niềm tin.' },
  { text: '🙏 Thắp hương xin bài đẹp, tổ tiên bảo tự đánh đi.' },
  { text: '😇 Bác chưa nhìn trộm bài ai bao giờ. Hôm nay thì chưa.' },
  { text: '🪑 Ngồi xích vào, chiếu còn rộng, tim bác cũng rộng.' },
  { text: '👻 Đêm rồi còn chơi à? Coi chừng ma nó xin một chân.' },
]
// `told`: các câu đã nói, mới nhất ở cuối; nói gần hết mới quay lại câu cũ nhất
export function joke(told, rng = Math.random) {
  told.splice(0, told.length - (JOKES.length - 10))
  const pool = JOKES.filter(j => !told.includes(j.text)), j = pool[Math.floor(rng() * pool.length)]
  told.push(j.text)
  return j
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
