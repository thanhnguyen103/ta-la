// Chân dung ba người chơi máy, vẽ bằng SVG trong khung 100x100. Ghế 1: Cô Hoa, 2: Bác Tư, 3: Anh Dũng.
// Số 4 là Thần bài (tóc vuốt ngược, áo vest, nơ đen), chỉ hiện lúc chờ giải thích.
const INK = '#2b1a14'
const LOOK = {
  1: { bg: '#ffb3c7', skin: '#ffe3d0', shirt: '#e2557f', iris: '#8a3b5e', brow: '#5a2b2b', eyeY: 58, mouthY: 77 },
  2: { bg: '#a9d8c6', skin: '#f3cba6', shirt: '#7a4e2d', iris: '#4d3a2a', brow: '#8d8d92', eyeY: 56, mouthY: 79 },
  3: { bg: '#ffd27a', skin: '#f8cfa8', shirt: '#2f7d4f', iris: '#1f5fa8', brow: '#1d2c4d', eyeY: 58, mouthY: 77 },
  4: { bg: '#e9b949', skin: '#f6cda4', shirt: '#1c1c26', iris: '#3a2418', brow: '#17131a', eyeY: 57, mouthY: 76 },
}

// Biểu cảm ứng với từng sự kiện trong talk.js
export const MOOD = {
  eat: 'happy', eaten: 'shock', eatLast: 'star', eatenLast: 'angry', lay: 'smug', mom: 'cry', send: 'happy',
  idle: 'calm', slow: 'sleepy', win: 'happy', full: 'star', lose: 'cry',
}

const line = (d, w = 2.4, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const shape = (d, fill, w = 2) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`

const open = (x, y, iris) => `
  <ellipse cx="${x}" cy="${y}" rx="7.5" ry="9" fill="#fff"/>
  <ellipse cx="${x}" cy="${y + 1}" rx="5.8" ry="7.8" fill="${iris}"/><ellipse cx="${x}" cy="${y + 1.5}" rx="2.8" ry="4.2" fill="#160d0a"/>
  <circle cx="${x - 2}" cy="${y - 2.5}" r="2.3" fill="#fff"/><circle cx="${x + 2.4}" cy="${y + 4.6}" r="1.2" fill="#fff"/>
  ${line(`M${x - 8.5} ${y - 4} Q${x} ${y - 12.5} ${x + 8.5} ${y - 4}`, 3)}`
const star = (x, y, r, fill) => `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28}Z" fill="${fill}"/>`

const EYES = {
  calm: open,
  angry: open,
  happy: (x, y) => line(`M${x - 7.5} ${y + 3} Q${x} ${y - 9} ${x + 7.5} ${y + 3}`, 3.4),
  cry: (x, y) => line(`M${x - 7} ${y - 1} Q${x} ${y + 6} ${x + 7} ${y - 1}`, 3.2),
  shock: (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="2.2" fill="${INK}"/>`,
  star: (x, y) => `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="10" fill="#e8731a" stroke="${INK}" stroke-width="2.4"/>${star(x, y, 8, '#fff6b0')}`,
  smug: (x, y, iris) => `<path d="M${x - 8} ${y - 1} H${x + 8} Q${x + 6} ${y + 8} ${x} ${y + 8} Q${x - 6} ${y + 8} ${x - 8} ${y - 1}Z" fill="#fff"/>
    <path d="M${x - 5} ${y - 1} H${x + 5} Q${x + 5} ${y + 7} ${x} ${y + 7} Q${x - 5} ${y + 7} ${x - 5} ${y - 1}Z" fill="${iris}"/><circle cx="${x - 1.6}" cy="${y + 1.8}" r="1.5" fill="#fff"/>${line(`M${x - 9} ${y - 1} H${x + 9}`, 3.2)}`,
  sleepy: (x, y) => line(`M${x - 7.5} ${y + 2} H${x + 7.5}`, 3.2),
}

// Lông mày: độ lệch của đầu trong và đầu ngoài so với bình thường
const BROWS = { calm: [0, 0], happy: [-2, 0], smug: [2, -3], shock: [-5, -3], cry: [-5, 2], star: [-4, -3], angry: [5, -4], sleepy: [0, 1] }

const MOUTHS = {
  calm: y => line(`M44 ${y - 1} Q50 ${y + 4} 56 ${y - 1}`),
  happy: y => shape(`M41 ${y - 3} Q50 ${y - 1} 59 ${y - 3} Q58 ${y + 8} 50 ${y + 8} Q42 ${y + 8} 41 ${y - 3}Z`, '#b5322f'),
  smug: y => line(`M42 ${y} Q52 ${y + 5} 60 ${y - 4}`, 2.8),
  shock: y => shape(`M50 ${y - 5} Q56 ${y - 5} 56 ${y + 2} Q56 ${y + 8} 50 ${y + 8} Q44 ${y + 8} 44 ${y + 2} Q44 ${y - 5} 50 ${y - 5}Z`, '#7c2320'),
  cry: y => line(`M40 ${y + 3} q3.3 -6 6.6 0 q3.3 6 6.6 0 q3.3 -6 6.6 0`, 2.8),
  star: y => shape(`M38 ${y - 5} Q50 ${y - 2} 62 ${y - 5} Q61 ${y + 10} 50 ${y + 10} Q39 ${y + 10} 38 ${y - 5}Z`, '#b5322f') + `<path d="M43 ${y + 6} Q50 ${y} 57 ${y + 6} Q50 ${y + 11} 43 ${y + 6}Z" fill="#ff8d86"/>`,
  angry: y => shape(`M40 ${y - 2} H60 V${y + 6} H40Z`, '#fff') + line(`M40 ${y + 2} H60 M46.6 ${y - 2} V${y + 6} M53.3 ${y - 2} V${y + 6}`, 1.4),
  sleepy: y => `<ellipse cx="52" cy="${y + 1}" rx="3.4" ry="3" fill="#7c2320"/>`,
}

const DROP = (x, y) => `<path d="M${x} ${y} q6 9 0 13 q-6 -4 0 -13Z" fill="#7fd0ff" stroke="#2a78b0" stroke-width="1.4"/>`
const EXTRAS = {
  shock: () => DROP(82, 26) + DROP(15, 34),
  cry: y => `<path d="M33 ${y + 5} h9 l1 24 q-6 5 -11 0Z M58 ${y + 5} h9 l1 24 q-6 5 -11 0Z" fill="#7fd0ff" opacity=".9"/>`,
  star: () => star(14, 22, 10, '#fff') + star(87, 30, 7, '#fff') + star(84, 74, 6, '#fff'),
  angry: () => `<g stroke="#d3201c" stroke-width="3.6" fill="none" stroke-linecap="round"><path d="M76 12 q1 7 -6 8 M82 12 q-1 7 6 8 M76 32 q1 -7 -6 -8 M82 32 q-1 -7 6 -8"/></g>`,
  sleepy: () => `<g fill="#fff" stroke="${INK}" stroke-width="1" font-family="system-ui" font-weight="900"><text x="74" y="26" font-size="17">z</text><text x="85" y="15" font-size="12">z</text></g>`,
}
const BLUSH = y => `<g fill="#ff7d7d" opacity=".5"><ellipse cx="30" cy="${y + 12}" rx="5.5" ry="3"/><ellipse cx="70" cy="${y + 12}" rx="5.5" ry="3"/></g>`

const BACK = {
  1: shape('M13 52 Q9 7 50 7 Q91 7 87 52 Q87 78 94 100 H6 Q13 78 13 52Z', '#4a2338'),
  2: '',
  3: '',
  4: '',
}
const FRONT = {
  1: shape('M20 57 Q15 15 50 14 Q85 15 80 57 Q79 43 71 34 Q67 45 60 34 Q55 46 46 34 Q41 46 32 35 Q22 43 20 57Z', '#5d2c46')
    + line('M30 22 Q42 16 56 19', 2.6, '#a35d80')
    + `<g transform="translate(78 26)" stroke="${INK}" stroke-width="1.3">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-6.5" rx="4.6" ry="6.2" fill="#ff5f7a" transform="rotate(${a})"/>`).join('')}<circle r="3.4" fill="#ffd84d"/></g>`,
  2: shape('M20 57 Q12 20 42 14 Q78 8 82 40 Q83 50 80 57 Q79 45 73 37 Q62 29 47 31 Q30 33 27 43 Q22 47 20 57Z', '#c9c9cf')
    + line('M34 22 Q48 15 64 20 M31 29 Q44 22 58 24', 1.8, '#8d8d92')
    + line('M40 41 Q50 38 60 41', 1.6, '#b98a62'),
  3: shape('M19 55 L8 42 L18 37 L8 22 L25 24 L25 8 L41 16 L51 1 L59 15 L76 6 L76 22 L93 22 L83 36 L92 44 L81 55 Q79 44 72 37 L63 44 L56 36 L46 45 L39 36 L30 43 Q22 45 19 55Z', '#26396b')
    + line('M34 17 L38 25 M53 10 L54 20 M70 15 L67 24', 2.2, '#5f7fd0')
    + shape('M20 42 Q50 29 80 42 L80 49 Q50 36 20 49Z', '#d9342b') + shape('M80 42 L95 36 L91 45 L97 53 L80 49Z', '#d9342b'),
  4: shape('M20 56 Q10 34 22 19 Q34 3 58 6 Q86 9 84 36 Q84 47 80 56 Q79 44 74 37 Q70 29 60 28 Q48 30 38 27 Q29 31 26 40 Q22 46 20 56Z', '#1d1a24')
    + line('M36 23 Q46 11 66 13 M46 24 Q56 17 74 22 M27 31 Q28 20 38 14', 2.2, '#77728c'),
}
// Râu, kính vẽ trên mắt
const OVER = {
  1: () => '',
  2: y => `<g fill="none" stroke="${INK}" stroke-width="2"><circle cx="37" cy="${y}" r="12"/><circle cx="63" cy="${y}" r="12"/><path d="M49 ${y - 1} q1 -2 2 0 M25 ${y - 2} L20 ${y - 4} M75 ${y - 2} L80 ${y - 4}"/></g>`
    + shape('M50 71 Q42 66 32 74 Q41 77 50 74 Q59 77 68 74 Q58 66 50 71Z', '#d8d8dd', 1.6),
  3: () => line('M66 70 l7 4 M68 75 l5 -5', 1.8, '#c07a50'),
  4: () => line('M50 64 q3 4 -1 5', 1.8, '#b98a62')
    + shape('M34 88 L50 100 L66 88 L70 101 H30Z', '#fff', 1.6) + shape('M50 95 L38 89 V101Z M50 95 L62 89 V101Z', '#111', 1.4) + '<circle cx="50" cy="95" r="2.6" fill="#111"/>',
}

export function face(seat, mood = 'calm') {
  const { bg, skin, shirt, iris, brow, eyeY: y, mouthY } = LOOK[seat]
  const [inner, outer] = BROWS[mood], by = y - 15
  return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>
    ${BACK[seat]}${shape('M8 102 Q12 88 40 86 H60 Q88 88 92 102Z', shirt)}${shape('M42 80 H58 V88 Q50 94 42 88Z', skin)}
    <circle cx="21" cy="60" r="6" fill="${skin}" stroke="${INK}" stroke-width="2"/><circle cx="79" cy="60" r="6" fill="${skin}" stroke="${INK}" stroke-width="2"/>
    ${shape('M22 48 Q21 74 38 85 Q50 93 62 85 Q79 74 78 48 Q76 20 50 20 Q24 20 22 48Z', skin)}
    ${seat === 2 ? shape('M43 88 Q50 104 57 88 Q50 92 43 88Z', '#d8d8dd', 1.6) : ''}
    ${mood === 'shock' || seat === 4 ? '' : BLUSH(y)}${EYES[mood](37, y, iris)}${EYES[mood](63, y, iris)}
    ${MOUTHS[mood](mouthY)}${OVER[seat](y)}${FRONT[seat]}
    ${line(`M29 ${by + outer} L44 ${by + inner} M71 ${by + outer} L56 ${by + inner}`, seat === 1 ? 2.4 : 4, brow)}
    ${EXTRAS[mood]?.(y) ?? ''}</svg>`
}

// Bàn tay cầm bài đeo nhẫn ngọc của Thần bài
export const hand = `<svg class="fist" viewBox="0 0 60 44" aria-hidden="true">${shape('M14 44 V30 H46 V44Z', '#fff')}${shape('M12 34 Q6 20 14 12 Q18 6 25 9 Q30 4 36 9 Q43 7 46 14 Q54 20 48 34 Q30 40 12 34Z', '#f6cda4')}
  ${line('M25 10 Q23 16 25 21 M36 10 Q34 16 36 21 M14 24 Q28 20 40 27', 1.8)}<ellipse cx="30.5" cy="17" rx="6" ry="4.6" fill="#1fa56b" stroke="${INK}" stroke-width="1.6"/><circle cx="28.6" cy="15.6" r="1.4" fill="#d9ffe9"/></svg>`

export const tint = seat => LOOK[seat].bg
