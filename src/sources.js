// The ID pass records the visible wall, incidence and edge margin at each
// pixel. An occluded wall contributes no samples even if its footprint is large.
export function scoreWalls(rgba, count) {
  const scores = new Float64Array(count)
  for (let i = 0; i < rgba.length; i += 4) {
    const id = rgba[i] + rgba[i + 1] * 256 - 1
    if (id >= 0 && id < count) scores[id] += rgba[i + 2] / 255
  }
  return scores
}
export function chooseWalls(scores, minimum = 48) {
  const result = new Uint8Array(scores[0].length)
  const counts = scores.map(() => 0)
  for (let id = 0; id < result.length; id++) {
    let best = minimum
    for (let i = 0; i < scores.length; i++)
      if (scores[i][id] >= best && (result[id] === 0 || scores[i][id] > best)) {
        best = scores[i][id]
        result[id] = i + 1
      }
    if (result[id]) counts[result[id] - 1]++
  }
  return { result, counts }
}

export function buildingRef(region, b) {
  if (region?.source === 'CityJSON')
    return { sceneId: region.objectIds[Number(b[0].slice(3)) - 1] }
  return region?.source === 'OpenFreeMap' ? { sceneId: b[0] } : { osm: b[0] }
}

export function heightLabel(region, b) {
  if (region.source === 'CityJSON') return '3D 파일 높이'
  return [
    region.source === 'OpenFreeMap' ? '타일 표현 높이' : '지도 높이',
    '층수 환산',
    '추정 높이',
  ][b[6]]
}
