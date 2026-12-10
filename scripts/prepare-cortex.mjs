import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'

const source = process.argv[2]
if (!source) throw new Error('Provide the extracted pial_Full_obj directory')

function readObj(name) {
  const positions = []
  const faces = []
  for (const line of readFileSync(join(source, name), 'utf8').split(/\r?\n/)) {
    if (line.startsWith('v ')) {
      const [x, y, z] = line.trim().slice(2).split(/\s+/).map(Number)
      // FreeSurfer RAS to scene axes. The rotation keeps face winding intact.
      positions.push(-x, z, y)
    } else if (line.startsWith('f ')) {
      faces.push(...line.trim().slice(2).split(/\s+/).map((vertex) => Number(vertex) - 1))
    }
  }
  return { positions: Float32Array.from(positions), faces: Uint32Array.from(faces) }
}

await MeshoptSimplifier.ready
const hemispheres = ['rh.pial.obj', 'lh.pial.obj'].map(readObj)
const min = [Infinity, Infinity, Infinity]
const max = [-Infinity, -Infinity, -Infinity]
for (const { positions } of hemispheres) {
  positions.forEach((value, i) => {
    const axis = i % 3
    min[axis] = Math.min(min[axis], value)
    max[axis] = Math.max(max[axis], value)
  })
}
const scale = 3.56 / (max[2] - min[2])
const combinedPositions = []
const combinedFaces = []
for (const { positions, faces } of hemispheres) {
  const [simplified, error] = MeshoptSimplifier.simplify(faces, positions, 3, 51000, 0.003)
  const [remap, count] = MeshoptSimplifier.compactMesh(simplified)
  const offset = combinedPositions.length / 3
  const compact = new Float32Array(count * 3)
  remap.forEach((vertex, original) => {
    if (vertex >= count) return
    for (let axis = 0; axis < 3; axis++) {
      compact[vertex * 3 + axis] =
        (positions[original * 3 + axis] - (min[axis] + max[axis]) / 2) * scale
    }
  })
  combinedPositions.push(...compact)
  for (const index of simplified) combinedFaces.push(index + offset)
  console.log(`${faces.length / 3} → ${simplified.length / 3} faces; ${count} vertices; relative error ${error}`)
}

if (combinedPositions.length / 3 > 65536) throw new Error('Cortex exceeds the 16-bit index format')
const asset = Buffer.alloc(8 + combinedPositions.length * 4 + combinedFaces.length * 2)
asset.writeUInt32LE(combinedPositions.length / 3, 0)
asset.writeUInt32LE(combinedFaces.length, 4)
combinedPositions.forEach((value, i) => asset.writeFloatLE(value, 8 + i * 4))
combinedFaces.forEach((value, i) => asset.writeUInt16LE(value, 8 + combinedPositions.length * 4 + i * 2))
writeFileSync(new URL('../src/brain/cortex.bin', import.meta.url), asset)
