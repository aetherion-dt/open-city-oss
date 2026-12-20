// Canonical IDs allow direct addressing without building a scene per asset.
export const towers = { A: 20, B: 32, C: 48 }
export const kinds = { Z: 18, S: 120, L: 200 }
export function locate(input) {
  const match = /^([ABC])-([1-9]\d?)(?:-([ZSL])([1-9]\d{0,2}))?$/.exec(
    input.trim().toUpperCase(),
  )
  if (!match) return null
  const [, tower, floor, kind = 'Z', number = '1'] = match
  if (+floor > towers[tower] || +number > kinds[kind]) return null
  const zone =
    kind === 'Z'
      ? +number
      : kind === 'S'
        ? 7 + Math.floor((number - 1) / 10)
        : 1 + Math.floor(((number - 1) * 18) / 200)
  return {
    tower,
    floor: +floor,
    kind,
    number: +number,
    zone,
    code: tower + '-' + floor + '-' + kind + number,
  }
}
