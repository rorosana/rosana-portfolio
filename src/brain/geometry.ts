import { subdivide } from './subdivide'
import { FileLoader } from 'three'
import cortexUrl from './cortex.bin?url'

export { cortexUrl }

export class CortexLoader extends FileLoader {
  constructor() {
    super()
    this.setResponseType('arraybuffer')
  }
}

export function readCortex(data: string | ArrayBuffer) {
  if (typeof data === 'string') throw new Error('Expected binary cortex asset')

  const header = new DataView(data)
  const count = header.getUint32(0, true)
  const indexCount = header.getUint32(4, true)
  const base = new Float32Array(data, 8, count * 3)
  const triangles = new Uint16Array(data, 8 + base.byteLength, indexCount)
  const { positions, faces } = subdivide(base, triangles)

  // Deduplicate even where more than two faces meet along a fold.
  const visited = new Set<number>()
  const edges = new Uint32Array(faces.length)
  let offset = 0
  for (let i = 0; i < faces.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = faces[i + j]
      const b = faces[i + (j + 1) % 3]
      const key = a * (positions.length / 3) + b
      if (a < b && !visited.has(key)) {
        visited.add(key)
        edges[offset++] = a
        edges[offset++] = b
      }
    }
  }
  return { positions, faces, edges: edges.subarray(0, offset), probeCount: count }
}
