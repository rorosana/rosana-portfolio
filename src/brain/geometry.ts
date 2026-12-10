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
  const positions = new Float32Array(data, 8, count * 3)
  const faces = new Uint16Array(data, 8 + positions.byteLength, indexCount)
  const edges: number[] = []
  const visited = new Set<number>()

  function addEdge(a: number, b: number) {
    const low = Math.min(a, b)
    const high = Math.max(a, b)
    const key = low * count + high
    if (visited.has(key)) return
    visited.add(key)
    // Keep a sparse, deterministic subset of actual triangle edges.
    const bucket = (Math.imul(low + 1, 374761393) ^ Math.imul(high + 1, 668265263)) >>> 29
    if (bucket < 3) {
      edges.push(low, high)
    }
  }

  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]]
    addEdge(a, b)
    addEdge(b, c)
    addEdge(c, a)
  }

  return { positions, faces, edges: Uint16Array.from(edges) }
}
