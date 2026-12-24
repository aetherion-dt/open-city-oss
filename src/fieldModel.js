import { impactModel, changes } from './impact.js'
import { busRoutes } from './dayCycle.js'
import { demand } from './mobility.js'
import { dist } from './access.js'
import { storm } from './runoff.js'

// Compare a single service using the stop patterns of two mapped routes.
export function routeChoices({ data, points }) {
  const routes = busRoutes(data)
  const base = routes[0]
  const within = (route) => (p) => route.stops.some((s) => dist(s, p) <= 150)
  const before = within(base)
  return routes
    .slice(1)
    .filter((r) => r.ref !== base.ref)
    .map((route) => {
      const delta = changes(points, before, within(route))
      return {
        ...delta,
        lines: [base, route],
        site: delta.gain[0] || delta.loss[0] || route.stops[0],
      }
    })
    .filter((r) => r.plus + r.minus > 0)
    .sort((a, b) => b.plus + b.minus - a.plus - a.minus)
}
export function fieldModel(input, topic, t) {
  const { points, b, data, shadows } = input
  if (topic === 'bus') {
    const list = routeChoices(input)
    return {
      options: list.map((r) => r.lines.map((l) => l.ref).join(' → ')),
      test: (i) => list[i],
    }
  }
  if (topic === 'crowd') {
    const people = 3000
    const flow = demand(data.baseline, people)
    const line = flow.peak?.line
    const site = line
      ? { x: (line[0] + line[2]) / 2, z: (line[1] + line[3]) / 2 }
      : data.chosen
    const durations = [60, 90, 120]
    return {
      options: durations.map(
        (d) =>
          t(
            d + '분에 걸쳐 도착',
            'Arrive over ' + d + ' minutes',
            d + '分に分けて到着',
          ),
      ),
      test: (i) => ({
        site,
        flow,
        people,
        minutes: durations[i],
        rates: [30, durations[i]].map((m) =>
          line ? Math.ceil(flow.peak.people / m) : null,
        ),
      }),
    }
  }
  const heat = topic === 'heat'
  const { site } = impactModel(input).suggest(heat ? 3 : 4)
  if (heat) {
    const shade = new Set(points.filter((_, i) => shadows[i]))
    const radii = [12, 6, 9]
    return {
      options: radii.map(
        (n) => t('그늘 반경 ', 'Shade radius ', '日陰の半径 ') + n + ' m',
      ),
      test: (i) => ({
        site,
        radius: radii[i],
        ...changes(
          points,
          (p) => shade.has(p),
          (p) => shade.has(p) || dist(site, p) <= radii[i],
        ),
      }),
    }
  }
  const rates = [90, 60, 120]
  return {
    options: rates.map((n) =>
      t(
        `한 시간에 ${n} mm · 2시간`,
        `${n} mm an hour for 2 hours`,
        `1時間に${n} mm · 2時間`,
      ),
    ),
    test: (i) => {
      const depth = [[], [{ k: site.k, type: 'tank' }]].map(
        (plan) => storm(b, rates[i], 2, plan).peak,
      )
      return {
        site,
        rain: rates[i],
        depth,
        local: depth.map((d) => d[site.k] * 100),
        ...changes(points, ...depth.map((d) => (p) => d[b.index(p)] < 0.1)),
      }
    },
  }
}
