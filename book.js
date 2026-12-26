// Cẩm nang cao thủ: mỗi mẹo kèm một thế bài lấy từ ván thật, đã kiểm chứng bằng compare() là nước `good` hơn `bad`.
import { newGame, act } from './game.js'
import { guess, view } from './ai.js'

// Mỗi lá một chữ: A..Z là lá 0..25, a..z là lá 26..51
const cardOf = ch => { const n = ch.charCodeAt(0); return n < 91 ? n - 65 : n - 71 }
// '+' bốc, '<' ăn, '=' hạ, '^x' gửi lá x, còn lại là đánh lá đó
export const move = m => ({ '+': { type: 'draw' }, '<': { type: 'eat' }, '=': { type: 'lay' } })[m] ??
  { type: m[0] === '^' ? 'send' : 'discard', card: cardOf(m.at(-1)) }

export const TIPS = [
  { id: 'doi', group: 'Nền tảng', title: 'Giữ đôi, bỏ lá lẻ',
    text: `<p>Đừng vội ném lá to. Một đôi như J♦ J♣ có hai cửa ghép: J♠ và J♥. Lá nhỏ đứng một mình thì gần như vô dụng.</p>
      <p>Đầu ván còn nhiều lượt, cứ giữ đôi và cạ hai đầu, bỏ lá không ghép được với lá nào. Càng về cuối ván, lá to càng nặng, lúc đó mới tính tới chuyện bỏ.</p>`,
    goal: 'Nọc còn nhiều. Bỏ lá to hay lá lẻ?', good: 'O', bad: 'q',
    pos: [0, 'TqCkbfpXLcNPdKxGrAhuZHoeSlYaJQWEstyziwFMRVjmDnUvIBgO', 'k + x + u < z +'] },
  { id: 'gui', group: 'Nền tảng', title: 'Gửi hết rồi mới đánh',
    text: `<p>Đã hạ phỏm thì được gửi lá lẻ vào phỏm của bất kỳ ai trên bàn. Gửi không mất lượt, mỗi lá gửi được là bớt hẳn điểm rác của lá đó.</p>
      <p>Nhìn hết các phỏm trên bàn trước khi đánh: bộ ba còn thiếu lá thứ tư, và hai đầu của mỗi dây.</p>`,
    goal: 'Lượt cuối. Có lá nào gửi được không?', good: '^z', bad: 'z',
    pos: [2, 'LOKluydzJHCxqnPwfQVUjaeSkXZsiBmtAchrNoGbWYgDvREFpMTI', 'k + r + u + q + j < c + l + n + v < m + d + g + I + W + = y < = p + = e + = o + ='] },
  { id: 'chay', group: 'Nền tảng', title: 'Cuối ván: chạy điểm',
    text: `<p>Khi không còn lượt để ghép thêm, đôi và cạ hết giá trị. Lúc này chỉ còn tổng điểm rác: bỏ lá to nhất trước.</p>
      <p>Lỗi hay gặp là tiếc cạ J-Q vì "chỉ thiếu một lá", rồi ôm hơn hai chục điểm tới hết ván.</p>`,
    goal: 'Nọc còn 1 lá. Giữ cạ J-Q hay chạy điểm?', good: 's', bad: 'R',
    pos: [2, 'MJgPCGfsobnrYdwkzSjVlaKXcITFDBAxmiehURWpZHytqENvuOQL', 'l + x + f + u + v + Q + J + d + t + y + g + z + = p + = h + = ^C'] },
  { id: 'cuachet', group: 'Đọc bàn', title: 'Nhận ra cửa chết',
    text: `<p>Một đôi chỉ có giá trị khi hai lá còn lại chưa lộ. Cầm 10♣ 10♥ mà 10♠ 10♦ đã nằm trên bàn thì đôi đó chỉ là hai lá lẻ.</p>
      <p>Trước khi giữ một đôi hay một cạ, liếc bàn xem lá mình chờ đã ra chưa. Đây là thói quen dễ tập mà ăn điểm nhiều nhất.</p>`,
    goal: 'Bạn có đôi 10 và đôi K. Đôi nào còn sống?', good: 'n', bad: 'x',
    pos: [3, 'LMlcxzJaBOfDIqdjKuYGVRSZQPvmrUXCpbwsHTtiWNkeEFAghony', 'm + c < u + v + s + g + q + o < C + a + D + k + N +'] },
  { id: 'ne', group: 'Đọc bàn', title: 'Né nhà dưới',
    text: `<p>Lá bạn đánh ra chỉ nhà dưới ăn được. Lá an toàn là lá có các lá cùng số hoặc liền kề đã ra gần hết.</p>
      <p>Hai lá đều vô dụng với mình thì bỏ lá an toàn, dù nó nhỏ hơn vài điểm. Bị ăn một lá là mất điểm ngay, còn giúp nhà dưới có phỏm.</p>`,
    goal: '7♦ hay 10♦? Nhìn xem lá nào nhà dưới dễ ăn hơn.', good: 'a', bad: 'm',
    pos: [3, 'tNcIaQAwPnjOZxJGrypVXKlkYRWEquHUbMLSTfCFBzeohvgsDimd', 'd + w < Z < K + b + t + O + p + S + h + s + e + z +'] },
  { id: 'chot', group: 'Đọc bàn', title: 'Vòng chốt: an toàn hơn nhẹ bài',
    text: `<p>Đã hạ rồi mà còn bị ăn là bị ăn chốt, mất 4 điểm. Nhà dưới lại có thêm phỏm và bớt rác.</p>
      <p>Vì vậy ở lượt cuối, một lá nhỏ chắc chắn không ai ăn được thường tốt hơn lá to còn hở cửa.</p>`,
    goal: '7♠ nặng hơn, nhưng có an toàn không?', good: 'M', bad: 'Y',
    pos: [3, 'MDlKEvHTORShLnfBAzdcowpZIUaQeuNXrjCFgsYJPbWikxGyVtmq', 'e + v + z + w + X + T < t + x + k < D < h < I + Q + W + n + P + = r + ='] },
  { id: 'mom', group: 'Cao thủ', title: 'Thoát móm trước đã',
    text: `<p>Móm mất 4 điểm và không được gửi. Gần hết nọc mà chưa có phỏm nào thì mục tiêu duy nhất là có một phỏm, đừng nghĩ tới điểm rác.</p>
      <p>Giữ nhiều đôi, nhiều cạ còn sống nhất có thể, kể cả đôi Q đôi K. Về cuối ai cũng ném lá to, nên đôi to lại dễ được cho ăn.</p>`,
    goal: 'Nọc còn 4 lá, bạn chưa có phỏm. Giữ gì, bỏ gì?', good: 'k', bad: 't',
    pos: [1, 'otHfuCASnVjyxWJZTLGFgpDmqrUIzNevXsbOiYlEkQBwPRhadKcM', 'j + D + e + n + M + U + z + o + T + B + Q +'] },
  { id: 'khongan', group: 'Cao thủ', title: 'Có lá không nên ăn',
    text: `<p>Ăn được 1 điểm ngay, nhưng lá ăn phải nằm trong một phỏm. Ở thế này 7♣ chỉ ghép được với 7♦ và 7♥, mà hai lá đó đang ở trong hai phỏm khác.</p>
      <p>Ăn vào là đổi hai phỏm lấy một. Trước khi ăn, tự hỏi: ăn xong mình có thêm phỏm, hay chỉ xếp lại bài?</p>`,
    goal: 'Nhà trên vừa đánh 7♣. Ăn hay bốc?', good: '+', bad: '<',
    pos: [0, 'nfvHeibaxPqshLYBcQUMkCFpTAIjlGWtZwrKRdugmoSzyJVENODX', 'x + s + p < w + v + q + k + Z'] },
  { id: 'cau', group: 'Cao thủ', title: 'Câu bài',
    text: `<p>Bạn cầm 8♣ 8♥, cần thêm một lá 8. Đánh 7♠ làm mồi: 7♠ đã ra thì 8♠ khó vào dây hơn, nhà trên thấy 8♠ an toàn nên dễ thả ra cho bạn ăn.</p>
      <p><b>Có đáng không?</b> Cho máy đánh thử hàng nghìn thế bài:</p>
      <ul>
        <li>Mồi là <b>lá lẻ vốn định bỏ</b>: ăn được lá đang câu nhiều hơn chút ít, điểm gần như không đổi. Cứ câu, không mất gì.</li>
        <li>Phải <b>phá một cạ còn sống</b> để làm mồi: lỗ trung bình khoảng 0,3 điểm mỗi ván. Đừng câu.</li>
        <li>Nhà trên <b>không để ý bài đã ra</b> thì câu không có tác dụng. Chỉ câu người biết đếm bài.</li>
      </ul>
      <p>Máy mức Cao thủ và Thần bài có đếm bài nên câu được. Người thật có thể dễ hoặc khó mắc câu hơn máy.</p>`,
    goal: 'Bạn cần một lá 8. 7♠ và 5♥ đều là lá lẻ, bỏ lá nào thì dễ câu hơn?', good: 'Y', bad: 'T',
    pos: [1, 'AufVdYTmwHSbqsypvxWoQKRDEJMaZFIjtgCzLUcXPnOhNkBiGler', 'b + o + z + w < S < D + C +'] },
]

// Dựng lại thế bài. Bài úp của ba nhà và nọc được chia lại mỗi lần, để người chơi học cách nghĩ chứ không học thuộc.
export function setup({ pos: [dealer, deck, moves] }) {
  const s = newGame(dealer, Math.random, [...deck].map(cardOf))
  for (const m of moves.split(' ')) act(s, move(m))
  let world = null
  while (!world) world = guess(view(s, 0))
  const { me, sizes, ...fresh } = world
  fresh.money = [0, 0, 0, 0]
  return fresh
}
