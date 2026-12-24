'use strict'
// What the page works out from the gauge readings. No drawing and no text here.
const rainModel = (() => {
  const radians = Math.PI / 180

  // Great-circle distance in kilometres.
  function distance(a, b) {
    const half = (degrees) => Math.sin((degrees * radians) / 2) ** 2
    const h = half(b.latitude - a.latitude) +
      Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * half(b.longitude - a.longitude)
    return 2 * 6371.0088 * Math.asin(Math.sqrt(h))
  }

  // Totals are whole tenths of a millimetre, so that adding 288 readings leaves no rounding error.
  // A missing reading adds nothing, and its place is kept: a total with gaps is a lower limit.
  function read(stations) {
    return stations.map(({ id, name, latitude, longitude, mm }) => {
      const running = [], missing = []
      let total = 0, start = -1
      mm.forEach((value, i) => {
        if (Number.isFinite(value) && value >= 0) total += Math.round(value * 10)
        else missing.push(i)
        if (start < 0 && total >= 10) start = i
        running.push(total)
      })
      return { id, name, latitude, longitude, mm, running, missing, total, start }
    })
  }

  // How many times more rain the wetter gauge has. Null when neither reaches 1 mm, because a ratio of drops says nothing.
  function factor(a, b) {
    const more = Math.max(a, b), less = Math.min(a, b)
    return more < 10 ? null : less ? more / less : Infinity
  }

  // Other gauges by distance. Gauges with gaps are left out, because their total is unknown.
  function around(gauge, gauges) {
    return gauges.filter((other) => other !== gauge && !other.missing.length)
      .map((other) => ({ gauge: other, km: distance(gauge, other) }))
      .sort((a, b) => a.km - b.km || a.gauge.id.localeCompare(b.gauge.id))
  }

  // Every complete gauge against its nearest complete neighbour.
  function neighbours(gauges) {
    return gauges.filter((gauge) => !gauge.missing.length).flatMap((gauge) => {
      const near = around(gauge, gauges)[0]
      return near ? [{ gauge, other: near.gauge, km: near.km, factor: factor(gauge.total, near.gauge.total) }] : []
    })
  }

  function count(rows) {
    const known = rows.filter((row) => row.factor !== null)
    return {
      complete: rows.length,
      compared: known.length,
      twice: known.filter((row) => row.factor >= 2).length,
      half: known.filter((row) => row.factor >= 1.5).length,
    }
  }

  return { distance, read, factor, around, neighbours, count }
})()
