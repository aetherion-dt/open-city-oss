import addresses from '../data/places.json'

const normalize = (text) =>
  String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const enNames = {
  dxb: 'Dubai',
  nyc: 'New York',
  sel: 'Seoul',
  tyo: 'Tokyo',
  sin: 'Singapore',
  sf: 'San Francisco',
}

export function point(city, b) {
  return [
    city.lat - b[3] / 111320,
    city.lon + b[2] / (111320 * Math.cos((city.lat * Math.PI) / 180)),
  ]
}
export function indexCities(cities) {
  return cities.map((city) => {
    const items = city.map.b.map((b, i) => {
      const [address = '', ...aliases] =
        addresses[city.id]?.[b[0]] || b[12] || []
      const title = b[1] || '#' + b[0]
      const words = [title, b[0], address, ...aliases]
      if (b[0].startsWith('tile-'))
        words.push('Building ' + String(i + 1).padStart(3, '0'))
      return {
        city,
        i,
        b,
        title,
        address,
        words: words.filter(Boolean).map(normalize),
      }
    })
    return {
      city,
      items,
      cityWords: normalize(city.name + ' ' + (enNames[city.id] || '')),
    }
  })
}

export function lookup(index, term, scope) {
  const q = normalize(term),
    tokens = term.trim().split(/\s+/).map(normalize).filter(Boolean)
  const coords = term
    .trim()
    .match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*,\s*([+-]?\d{1,3}(?:\.\d+)?)$/)
  if (!q && term.trim()) return []
  const results = []
  for (const { city, items, cityWords } of index) {
    if (scope && city.id !== scope) continue
    const nearest = (lat, lon, label) => {
      const x =
          (lon - city.lon) * 111320 * Math.cos((city.lat * Math.PI) / 180),
        z = (city.lat - lat) * 111320
      if (Math.max(Math.abs(x), Math.abs(z)) > city.width / 2 + 5) return
      let distance = Infinity,
        choice
      for (const entry of items) {
        const d = Math.hypot(entry.b[2] - x, entry.b[3] - z)
        if (d < distance) {
          distance = d
          choice = entry
        }
      }
      if (choice && (coords || distance <= 100))
        results.push({
          ...choice,
          label,
          distance: Math.round(distance),
          rank: coords ? 0 : 4,
        })
    }
    if (coords) {
      nearest(+coords[1], +coords[2], term)
      continue
    }
    for (const item of items) {
      const { words } = item
      const rank = !q
        ? 3
        : words.includes(q)
          ? 0
          : words.some((w) => w.startsWith(q))
            ? 1
            : words.some((w) => w.includes(q))
              ? 2
              : tokens.every(
                    (t) =>
                      cityWords.includes(t) || words.some((w) => w.includes(t)),
                  )
                ? 3
                : 9
      if (rank < 9) results.push({ ...item, rank })
    }
    if (q.length >= 2) {
      const seen = new Set()
      for (const [label, lat, lon] of city.map.nearby || []) {
        if (seen.has(label) || !normalize(label).includes(q)) continue
        nearest(lat, lon, label)
        seen.add(label)
        if (seen.size === 15) break
      }
    }
  }
  return results.sort(
    (a, b) =>
      a.rank - b.rank ||
      (a.distance || 0) - (b.distance || 0) ||
      a.b[8] - b.b[8] ||
      b.b[4] - a.b[4],
  )
}
