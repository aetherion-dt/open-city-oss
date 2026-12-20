import { pool, buildings, floors, sun } from './analysis'
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const sum = (a) => a.reduce((x, y) => x + y, 0)
// A synthetic cohort, not metered premises. Use workday and hotel archetypes.
function record(day, hour, maxTemp, hotel, cloud) {
  const light = Math.max(0, sun(day, hour + 0.5)[1]) * (1 - cloud)
  const temp = maxTemp - 5 + 5 * Math.cos(((hour - 15) * Math.PI) / 12)
  const occupied = hotel
    ? 0.71 + 0.24 * Math.cos(((hour - 21) * Math.PI) / 12)
    : hour >= 8 && hour <= 18
      ? 1
      : 0.16
  const kwm2 =
    (5 +
      occupied * 10 +
      Math.max(0, temp - 22) * (1.25 + occupied * 0.89) +
      light * 21) /
    1000
  return { temp, light, occupied, kwm2 }
}
// Fit inverse-distance regression on 72 simulated days, hold out the target day.
function profile(date, temp, hotel) {
  const data = seq(72, (k) =>
    seq(24, (h) =>
      record(
        '2025-' + String((k % 12) + 1).padStart(2, '0') + '-15',
        h,
        25 + ((k * 13) % 24),
        hotel,
        ((k * 17) % 31) / 100,
      ),
    ),
  ).flat()
  const actual = seq(24, (h) => record(date, h, temp, hotel, 0.09))
  const predicted = actual.map((v) => {
    const near = data
      .map((u) => ({
        d:
          ((u.temp - v.temp) / 12) ** 2 +
          (u.light - v.light) ** 2 +
          (u.occupied - v.occupied) ** 2,
        p: u.kwm2,
      }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
    return (
      sum(near.map((q) => q.p / (q.d + 0.0001))) /
      sum(near.map((q) => 1 / (q.d + 0.0001)))
    )
  })
  return { actual: actual.map((v) => v.kwm2), predicted }
}
// Peak shaving with chilled water storage. Charge before 10:00, discharge
// later. Find the smallest feasible aggregate cap by monotonic bisection.
export function schedule(load, capacity) {
  const eta = 0.88,
    power = capacity / 3
  let lo = 0,
    hi = Math.max(...load)
  function plan(cap) {
    const delta = load.map((p, h) => (h < 10 ? 0 : Math.max(p - cap, 0)))
    const demand = sum(delta),
      headroom = load
        .slice(0, 10)
        .map((p) => Math.min(power, Math.max(0, cap - p)))
    if (
      Math.max(...load.slice(0, 10)) > cap ||
      demand > capacity ||
      Math.max(...delta) > power ||
      sum(headroom) * eta < demand
    )
      return
    return delta.map((d, h) =>
      h < 10
        ? sum(headroom)
          ? (headroom[h] * demand) / (eta * sum(headroom))
          : 0
        : -d,
    )
  }
  for (let i = 0; i < 35; i++) {
    const mid = (lo + hi) / 2
    if (plan(mid)) hi = mid
    else lo = mid
  }
  return plan(hi)
}
export function energy(date, temp, storage) {
  const types = [profile(date, temp, 0), profile(date, temp, 1)]
  const mix = pool.map((i) => {
    const b = buildings[i],
      hotel =
        /hotel|address|kempinski|residence/i.test(b[1]) ||
        (!b[1] && i % 2 === 0)
    return { i, area: b[11] * floors(i) * 0.8, profile: types[+hotel] }
  })
  const aggregate = (key) =>
    seq(24, (h) => sum(mix.map((m) => m.area * m.profile[key][h])) / 1000)
  const before = aggregate('actual'),
    forecast = aggregate('predicted')
  const cap = Math.max(...forecast) * storage
  const delta = schedule(forecast, cap)
  const after = before.map((v, i) => v + delta[i])
  const error = sum(before.map((v, i) => Math.abs(v - forecast[i]))) / 24
  return {
    mix,
    before,
    forecast,
    after,
    delta,
    error,
    cap,
    total: sum(before),
    used: sum(after),
  }
}
