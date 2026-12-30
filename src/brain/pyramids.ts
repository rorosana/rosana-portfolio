import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LineBasicMaterial, LineSegments, MathUtils, Vector3 } from 'three'
import type { Ray } from 'three'

const heightRatio = 0.48
const reach = 0.32
const groupSize = 7
const holdSeconds = 0.65

function makeWire() {
  const positions = new BufferAttribute(new Float32Array(18 * 3), 3).setUsage(DynamicDrawUsage)
  const lines = new LineSegments(
    new BufferGeometry().setAttribute('position', positions),
    new LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
  )
  lines.frustumCulled = false
  lines.visible = false
  lines.renderOrder = 3
  return { lines, positions, face: -1, amount: 0, goal: 0 }
}

export function createPyramids(vertices: BufferAttribute, faces: Uint32Array, folds: BufferAttribute) {
  const wires = Array.from({ length: groupSize * 3 }, makeWire)
  const drawn = new Set<number>()
  const candidates: { face: number, weight: number }[] = []
  const intersection = new Vector3()
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  const center = new Vector3(), normal = new Vector3(), edge = new Vector3()
  let remaining = 0

  // Each Loop subdivision block contains three corner triangles and one central triangle.
  function sample(i: number) {
    a.fromBufferAttribute(vertices, faces[i])
    b.fromBufferAttribute(vertices, faces[i + 4])
    c.fromBufferAttribute(vertices, faces[i + 8])
    center.copy(a).add(b).add(c).multiplyScalar(1 / 3)
    normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize()
  }

  // Test the refined surface in local space. Near the silhouette, fall back
  // to the nearest sample so the pointer can just miss the mesh.
  function locate(ray: Ray, target: Vector3) {
    let depth = Infinity
    let nearest = 0.44 ** 2
    for (let i = 0; i < faces.length; i += 12) {
      a.fromBufferAttribute(vertices, faces[i])
      const distance = ray.distanceSqToPoint(a)
      if (depth === Infinity && distance < nearest) {
        nearest = distance
        target.copy(a)
      }
      if (distance > 0.44 ** 2) continue
      for (let j = i; j < i + 12; j += 3) {
        a.fromBufferAttribute(vertices, faces[j])
        b.fromBufferAttribute(vertices, faces[j + 1])
        c.fromBufferAttribute(vertices, faces[j + 2])
        if (!ray.intersectTriangle(a, b, c, true, intersection)) continue
        const d = intersection.distanceToSquared(ray.origin)
        if (d < depth) {
          depth = d
          target.copy(intersection)
        }
      }
    }
    return depth < Infinity ? 1 : 1 - MathUtils.smoothstep(Math.sqrt(nearest), 0.08, 0.44)
  }

  function pick(ray: Ray, target: Vector3) {
    candidates.length = 0
    for (let i = 0; i < faces.length; i += 12) {
      a.fromBufferAttribute(vertices, faces[i])
      if (a.distanceToSquared(target) > (reach + 0.16) ** 2) continue
      if (Math.max(folds.getX(faces[i]), folds.getX(faces[i + 4]), folds.getX(faces[i + 8]),
        folds.getX(faces[i + 9]), folds.getX(faces[i + 10]), folds.getX(faces[i + 11])) > 0.48) continue
      sample(i)
      if (-normal.dot(ray.direction) < 0.38) continue
      const longest = Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a))
      if (longest > 0.16 ** 2 || longest < 0.055 ** 2) continue
      const distance = Math.sqrt(0.55 * ray.distanceSqToPoint(center) + 0.45 * center.distanceToSquared(target))
      const weight = 1 - MathUtils.smoothstep(distance, 0, reach)
      if (weight > 0.02) candidates.push({ face: i, weight })
    }
    candidates.sort((x, y) => y.weight - x.weight)
    const cutoff = candidates[groupSize]?.weight ?? 0
    for (const { face, weight } of candidates.slice(0, groupSize)) {
      const wire = wires.find(w => w.face === face) ?? wires.find(w => w.face < 0)
      if (!wire) continue
      wire.face = face
      // Feather the last few faces even where the network is dense.
      wire.goal = weight * MathUtils.smoothstep(weight - cutoff, 0, 0.18)
    }
  }

  function update(ray: Ray, target: Vector3, hit: boolean, moved: boolean, dt: number) {
    remaining = !hit ? 0 : moved ? holdSeconds : remaining - dt
    for (const wire of wires) wire.goal = 0
    if (remaining > 0) pick(ray, target)
    for (const wire of wires) {
      if (wire.face < 0) continue
      wire.amount = MathUtils.damp(wire.amount, wire.goal, wire.goal > wire.amount ? 24 : 15, dt)
      wire.lines.visible = wire.amount > 0.01
      if (!wire.lines.visible) {
        wire.face = -1
        wire.amount = 0
      }
    }

    // A shared base has a unique subdivision midpoint. Draw it once at peak opacity.
    drawn.clear()
    wires.sort((x, y) => y.amount - x.amount)
    for (const { lines, positions, face, amount } of wires) {
      if (face < 0) break
      sample(face)
      const side = (a.distanceTo(b) + b.distanceTo(c) + c.distanceTo(a)) / 3
      center.addScaledVector(normal, side * heightRatio * amount)
      let j = 0
      for (let k = 0; k < 3; k++) {
        const corner = faces[face + 4 * k]
        const mid = faces[face + 9 + k]
        const next = faces[face + 4 * ((k + 1) % 3)]
        if (!drawn.has(mid)) {
          drawn.add(mid)
          positions.copyAt(j++, vertices, corner)
          positions.copyAt(j++, vertices, mid)
          positions.copyAt(j++, vertices, mid)
          positions.copyAt(j++, vertices, next)
        }
        positions.copyAt(j++, vertices, corner)
        positions.setXYZ(j++, center.x, center.y, center.z)
      }
      lines.geometry.setDrawRange(0, j)
      positions.needsUpdate = true
      lines.material.opacity = 0.59 * amount
    }
  }

  function reset() {
    remaining = 0
    for (const wire of wires) {
      wire.lines.visible = false
      wire.face = -1
      wire.amount = 0
    }
  }

  function dispose() {
    for (const { lines } of wires) {
      lines.geometry.dispose()
      lines.material.dispose()
    }
  }

  return { wires, locate, update, reset, dispose }
}
