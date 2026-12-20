import { dist } from './access.js'

export function neighborhood(places, radius = 300) {
  const buses = places.filter((p) => p.code === 'bus_stop')
  const shops = places.filter((p) => p.kind === 'shop')
  const services = places.filter((p) => p.kind === 'public')
  function nearest(p, list) {
    return list.map((q) => ({ q, m: dist(p, q) })).sort((a, b) => a.m - b.m)[0]
  }
  const links = buses.map((p) => ({
    p,
    shop: nearest(p, shops),
    service: nearest(p, services),
  }))
  const connected = links.filter(
    (l) => l.shop?.m <= radius && l.service?.m <= radius,
  )
  return { buses, shops, services, connected, links, nearest }
}

export function tally(files, project) {
  const seen = new Set(),
    votes = { A: 0, B: 0, neither: 0 }
  let n = 0,
    sum = 0,
    duplicates = 0,
    rejected = 0,
    legacy = 0
  for (const raw of files) {
    try {
      const data = JSON.parse(raw)
      const { choice, sunWeight, id } = data
      if (
        JSON.stringify(data.project) !== JSON.stringify(project) ||
        !Object.hasOwn(votes, choice) ||
        typeof choice !== 'string' ||
        !Number.isInteger(sunWeight) ||
        sunWeight < 0 ||
        sunWeight > 100
      )
        throw Error()
      if (id !== undefined) {
        if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) throw Error()
        if (seen.has(id)) {
          duplicates++
          continue
        }
        seen.add(id)
      } else legacy++
      votes[choice]++
      sum += sunWeight
      n++
    } catch {
      rejected++
    }
  }
  return {
    n,
    votes,
    sun: n ? Math.round(sum / n) : null,
    duplicates,
    rejected,
    legacy,
  }
}
