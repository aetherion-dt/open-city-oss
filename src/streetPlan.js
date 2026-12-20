// A straightened sunny section, divided into four non-overlapping bays.
export const prices = [0, 10, 15, 8, 20]
export const speeds = [0.9, 0.75, 0.6]
export const spent = (plan) => plan.reduce((sum, item) => sum + prices[item], 0)
export function placeStreet(plan, index, item, budget) {
  const next = plan.slice()
  next[index] = item
  if (spent(next) > budget) return 'budget'
  if (next.filter((x) => x === 4).length > 1) return 'stop'
  return next
}
export function streetOutcome(length, plan, person) {
  const bay = length / 4
  const shade = plan.reduce(
    (m, item) => m + (item === 1 ? Math.min(4, bay) : item === 2 ? bay : 0),
    0,
  )
  const stop = plan.indexOf(4)
  const walk = stop < 0 ? length : (stop + 0.5) * bay
  const seats = plan.flatMap((x, i) => (x === 3 ? [(i + 0.5) * bay] : []))
  let gap = 0,
    last = 0
  for (const p of [...seats, length]) {
    gap = Math.max(gap, p - last)
    last = p
  }
  // Bays B and D have a narrower furnishing strip in the street illustration.
  const widths = plan.map(
    (x, i) => [2.7, 2, 2.7, 2][i] - [0, 0.55, 0.2, 0.75, 1.05][x],
  )
  const narrow = widths.filter((w) => w < [1, 1.15, 1.5][person]).length
  return {
    walk,
    shade,
    sun: Math.round((length - shade) / speeds[person]),
    gap,
    narrow,
    seconds: Math.round(walk / speeds[person]),
  }
}
