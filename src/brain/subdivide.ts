// One Loop subdivision step for a closed triangular surface.
export function subdivide(positions: Float32Array, faces: Uint16Array) {
  const count = positions.length / 3
  const refined = new Float32Array((count + faces.length / 2) * 3)
  const triangles = new Uint32Array(faces.length * 4)
  const degree = new Uint16Array(count)
  const midpoints = new Map<number, number>()
  const incidence = new Uint8Array(faces.length / 2)

  function split(a: number, b: number, opposite: number) {
    const key = Math.min(a, b) * count + Math.max(a, b)
    let index = midpoints.get(key)
    if (index === undefined) {
      index = count + midpoints.size
      midpoints.set(key, index)
      degree[a]++
      degree[b]++
      for (let k = 0; k < 3; k++) {
        const x = positions[a * 3 + k]
        const y = positions[b * 3 + k]
        refined[a * 3 + k] += y
        refined[b * 3 + k] += x
      }
    }
    // A few edges in cortex.bin have four incident triangles instead of two.
    incidence[index - count]++
    for (let k = 0; k < 3; k++) {
      refined[index * 3 + k] += positions[opposite * 3 + k]
    }
    return index
  }

  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i]
    const b = faces[i + 1]
    const c = faces[i + 2]
    const ab = split(a, b, c)
    const bc = split(b, c, a)
    const ca = split(c, a, b)
    triangles.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], i * 4)
  }

  for (const [key, index] of midpoints) {
    const a = Math.floor(key / count)
    const b = key % count
    for (let k = 0; k < 3; k++) {
      const endpoints = positions[a * 3 + k] + positions[b * 3 + k]
      const oppositeMean = refined[index * 3 + k] / incidence[index - count]
      refined[index * 3 + k] = endpoints * 3 / 8 + oppositeMean / 4
    }
  }

  for (let i = 0; i < count; i++) {
    const n = degree[i]
    if (!n) {
      refined.set(positions.subarray(i * 3, i * 3 + 3), i * 3)
      continue
    }
    const weight = 5 / 8 - (3 / 8 + Math.cos(2 * Math.PI / n) / 4) ** 2
    for (let k = i * 3; k < i * 3 + 3; k++) {
      refined[k] = (1 - weight) * positions[k] + weight * refined[k] / n
    }
  }

  return { positions: refined.subarray(0, (count + midpoints.size) * 3), faces: triangles }
}
