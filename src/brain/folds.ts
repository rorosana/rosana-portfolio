import { MathUtils, Vector3 } from 'three'
import type { BufferAttribute, InterleavedBufferAttribute } from 'three'

export function computeFolds(
  positions: Float32Array,
  faces: Uint32Array,
  normals: BufferAttribute | InterleavedBufferAttribute,
): Float32Array {
  const curvature = new Float32Array(normals.count)
  const degree = new Uint16Array(normals.count)
  const edge = new Vector3()
  const origin = new Vector3()
  const normal = new Vector3()

  // Each oriented triangle contributes one outgoing edge per corner.
  // In a valley, neighboring vertices rise along the outward normal.
  function accumulate(a: number, b: number) {
    edge.fromArray(positions, b * 3).sub(origin.fromArray(positions, a * 3)).normalize()
    curvature[a] += edge.dot(normal.fromBufferAttribute(normals, a))
    degree[a]++
  }

  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i]
    const b = faces[i + 1]
    const c = faces[i + 2]
    accumulate(a, b)
    accumulate(b, c)
    accumulate(c, a)
  }

  // Blend with the one-ring neighborhood before mapping curvature to light.
  const folds = new Float32Array(normals.count)
  for (let i = 0; i < normals.count; i++) {
    if (degree[i]) curvature[i] /= degree[i]
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i]
    const b = faces[i + 1]
    const c = faces[i + 2]
    folds[a] += curvature[b]
    folds[b] += curvature[c]
    folds[c] += curvature[a]
  }
  for (let i = 0; i < normals.count; i++) {
    const mean = folds[i] / (degree[i] || 1)
    folds[i] = MathUtils.smoothstep(0.5 * (curvature[i] + mean), 0, 0.14)
  }
  return folds
}
