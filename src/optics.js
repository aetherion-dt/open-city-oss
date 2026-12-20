// The camera projects to ideal pixels. The source JPEG remains unmodified.
export const radialFactor = (shot) =>
  shot?.k1 ? shot.k1 / shot.pose[6] ** 2 : 0

// Solve s + a*s^3 = 1 on the monotone branch. Calibration bounds the
// absolute corner coefficient to 0.08, away from a turning point.
export function inverseScale(a) {
  let s = 1
  for (let i = 0; i < 4; i++) {
    const b = a * s * s
    s -= (s + s * b - 1) / (1 + 3 * b)
  }
  return s
}
export function cornerScale(shot) {
  const k = radialFactor(shot)
  return k ? inverseScale((k * (shot.width ** 2 + shot.height ** 2)) / 4) : 1
}

export const plateShader = `
uniform vec2 radialUV;
vec2 sourceUV(vec2 uv) {
  vec2 offset=uv-.5;
  return uv+offset*dot(offset*offset,radialUV);
}
`

// Diagnostic overlays use the inverse mapping so the photo, manual picks
// and reprojection errors all stay in the same original pixel coordinates.
export function warpMesh(bytes, pic, k, zoom) {
  const { width: w, height: h } = pic
  const raw = new Uint32Array(bytes.buffer)
  const out = new Uint32Array(pic.data.buffer)
  for (let y = 0; y < h; y++) {
    const dy = y + 0.5 - h / 2
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - w / 2,
        s = zoom * inverseScale(k * (dx * dx + dy * dy))
      const u = Math.floor(w / 2 + dx * s),
        v = Math.floor(h / 2 + dy * s)
      out[y * w + x] = raw[(h - 1 - v) * w + u]
    }
  }
}
