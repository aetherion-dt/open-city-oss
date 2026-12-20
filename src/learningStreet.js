// Local coordinates along the curb. The same four bays are used by the
// editor, pedestrian playback and exported comparisons.
export function furniture({ box, group, leaf, round, cube }, count = 4) {
  const ink = 0x183c46,
    teal = 0x008377,
    oak = 0xd58c4d,
    cream = 0xffebc5
  return Array.from({ length: count }, (_, i) => {
    const pad = group()
    box(1, 0.042, 0, 3.7, 0.035, 0.97, i % 2 ? 0xcca879 : 0xb8cdbb)
    for (const s of [-1, 1]) box(1, 0.065, s * 0.47, 3.7, 0.015, 0.024, cream)
    const tree = group()
    box(1.38, 0.23, 0, 1.04, 0.46, 1.76, 0x905b3a)
    box(1.38, 0.47, 0, 1.09, 0.07, 1.81, oak)
    box(1.38, 2, 0, 0.24, 3.38, 0.24, 0x724529, round)
    for (let n = 0; n < 17; n++) {
      const a = n * 2.4
      box(
        1.38 + 0.35 * Math.cos(a),
        0.63,
        0.71 * Math.sin(a),
        0.33,
        0.42,
        0.38,
        n % 3 ? 0x699940 : 0xf79149,
        leaf,
      )
      box(
        1.03 + Math.cos(a) * 1.28,
        3.75 + (n % 4) * 0.39,
        1.11 * Math.sin(a),
        2.2,
        2.12,
        2.31,
        [0x397545, 0x689835, 0x9abf45, 0x568736][n % 4],
        leaf,
      )
    }
    for (const s of [-1, 1])
      box(1.38 + s * 0.41, 2.85, 0, 0.12, 1.81, 0.12, oak, round, -s * 0.49)
    const roof = group()
    for (const s of [-1, 1]) {
      box(1.87, 1.58, s * 0.43, 0.16, 3.16, 0.027, teal)
      box(0.15, 3.07, s * 0.43, 4.02, 0.12, 0.027, oak)
    }
    for (let j = 0; j < 12; j++)
      box(
        0.15,
        3.18,
        (j - 5.5) / 12,
        4.15,
        0.11,
        0.082,
        j % 3 ? 0x139c88 : cream,
      )
    const seat = group()
    for (let j = 0; j < 6; j++)
      box(1.06 + j * 0.097, 0.49, 0, 0.088, 0.09, 2.12, oak)
    for (let j = 0; j < 4; j++)
      box(1.6, 0.7 + j * 0.114, 0, 0.09, 0.1, 2.12, oak)
    for (const s of [-1, 1]) {
      box(1.31, 0.25, s * 0.8, 0.48, 0.49, 0.082, ink)
      box(1.6, 0.73, s * 0.8, 0.08, 0.67, 0.08, ink)
      box(1.31, 0.72, s * 0.8, 0.62, 0.075, 0.07, ink)
    }
    const stop = group()
    box(2, 1.52, 0, 0.1, 3.04, 0.1, ink, round)
    box(2, 2.65, 0, 1.21, 0.94, 0.15, 0xffb631)
    box(2, 2.7, 0.09, 0.71, 0.49, 0.04, ink)
    box(2, 2.77, 0.12, 0.59, 0.22, 0.02, cream)
    for (const s of [-1, 1]) box(2 + s * 0.23, 2.41, 0.1, 0.12, 0.13, 0.09, ink)
    box(2, 1.62, 0, 0.53, 0.82, 0.11, cream)
    for (let n = 0; n < 6; n++)
      box(2, 1.86 - n * 0.09, 0.069, 0.38, 0.035, 0.022, n % 2 ? teal : ink)
    box(2, 0.09, 0, 2.3, 0.07, 2.9, 0xffc541)
    return { pad, items: [null, tree, roof, seat, stop] }
  })
}
