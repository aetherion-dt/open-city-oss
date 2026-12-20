// Work in the local road frame. A node shared by three or more arms
// supplies the width, bearing and side road angle of the illustration.
export function junction(roads, site) {
  const nodes = new Map()
  for (const [w, p] of roads) {
    for (let j = 0; j < p.length; j += 2) {
      const x = p[j],
        z = p[j + 1],
        key = x + ',' + z
      if (!nodes.has(key)) nodes.set(key, { x, z, arms: [] })
      const node = nodes.get(key)
      for (const i of [j - 2, j + 2]) {
        if (i < 0 || i >= p.length) continue
        const dx = p[i] - x,
          dz = p[i + 1] - z
        if (Math.hypot(dx, dz) < 0.1) continue
        const a = Math.atan2(dz, dx)
        if (!node.arms.some((r) => Math.cos(r.a - a) > 0.99))
          node.arms.push({ a, w })
      }
    }
  }
  let best = null,
    distance = Infinity
  for (const node of nodes.values()) {
    const d = Math.hypot(site.x - node.x, site.z - node.z)
    if (d >= distance || node.arms.length < 3) continue
    for (const arm of node.arms.slice().sort((a, b) => b.w - a.w)) {
      if (arm.w < 7 || !node.arms.some((r) => Math.cos(r.a - arm.a) < -0.78))
        continue
      const side = node.arms.find((r) => Math.abs(Math.sin(r.a - arm.a)) > 0.6)
      if (!side) continue
      distance = d
      const heading = arm.a + (Math.sin(side.a - arm.a) < 0 ? Math.PI : 0)
      best = {
        ...node,
        heading,
        angle: side.a - heading - Math.PI / 2,
        width: arm.w,
        branch: side.w,
        distance,
      }
      break
    }
  }
  return best
}
export const profiles = {
  sel: {
    name: '서울 · 잠실',
    en: 'Jamsil · Seoul',
    shops: ['한강문고', '잠실 빵집', '서울약국', '소담 분식', '호수 꽃집'],
    walls: [0xf2e5d2, 0xb5cfd7, 0xa1b4c3, 0xe0cebd],
    bands: [0x165f69, 0x2e5380, 0x128360, 0xc64734, 0x4b617b],
    height: 17,
  },
  tyo: {
    name: '도쿄 · 신주쿠',
    en: 'Shinjuku · Tokyo',
    shops: ['新宿珈琲', '花見茶屋', 'ラーメン', '東京書店', '青空食堂'],
    walls: [0xc6b397, 0x9b725b, 0xe2ddd1, 0xaaafa6],
    bands: [0x53302b, 0x932e27, 0xb7351b, 0x203752, 0x265852],
    height: 9,
  },
  nyc: {
    name: '뉴욕 · 미드타운',
    en: 'Midtown · NYC',
    shops: ['MIDTOWN', 'DELI & GRILL', 'BAGELS', 'BOOKS', 'FIFTH AVE'],
    walls: [0x944531, 0xb46246, 0x87422e, 0xc98962],
    bands: [0x254b3d, 0x773029, 0x233548, 0x293233, 0x1d5c4b],
    height: 32,
  },
  sin: {
    name: '싱가포르 · 마리나 베이',
    en: 'Marina Bay · Singapore',
    shops: ['BAY GARDENS', 'KAYA CLUB', 'MARINA', 'KOPI HOUSE', 'ORCHID'],
    walls: [0xece9db, 0xf6e9d4, 0x8fccc7, 0xcce3dc],
    bands: [0x00675d, 0x0e8277, 0x158786, 0xb85827, 0x376671],
    height: 23,
  },
}
// Approach, brake, hold and depart. Distance is periodic without jumping at green.
export function traffic(time) {
  const u = time % 16
  const travel =
    u < 2
      ? 4 * u - u * u
      : u < 10
        ? 4
        : u < 12
          ? 4 + (u - 10) ** 2
          : 8 + (u - 12) * 4
  return {
    walk: u >= 2 && u < 10,
    phase: Math.max(0, Math.min(1, (u - 2) / 8)),
    travel: Math.floor(time / 16) * 24 + travel,
  }
}
