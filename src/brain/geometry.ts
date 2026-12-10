type Point = { x: number; y: number; z: number }

const pointsPerHemisphere = 1450
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
const connectionRadius = 0.145

function corticalSurface(direction: Point, side: number): Point {
  const { x, y, z } = direction
  const hemispherePhase = side * 0.44

  // Warp the course of the folds in two directions to create irregular crests.
  const across = y + 0.19 * Math.sin(4.3 * z + 2.4 * x + hemispherePhase)
  const along = z + 0.16 * Math.sin(4.7 * y - 2.9 * x)
  const primary = Math.sin(
    21 * (0.73 * across + 0.41 * along + 0.29 * x) +
      1.8 * Math.sin(6.6 * along - 3.1 * x + hemispherePhase),
  )
  const secondary = Math.sin(
    25 * (0.54 * along - 0.44 * x + 0.28 * across) +
      1.5 * Math.sin(6.4 * across + 3.2 * x - hemispherePhase),
  )
  const foldDepth = 0.066 * primary + 0.043 * secondary
  // Deepen a few curved grooves across the broad side of each hemisphere.
  const lateralTrace = y + 0.33 - 0.25 * z - 0.12 * Math.sin(3.1 * z)
  const centralTrace = z - 0.06 + 0.32 * y + 0.12 * Math.sin(4.5 * y)
  const lateralGroove = 0.084 * x * Math.exp(-((lateralTrace / 0.077) ** 2))
  const centralGroove = 0.064 * Math.max(0, y + 0.3) *
    Math.exp(-((centralTrace / 0.065) ** 2))
  const relief = foldDepth - lateralGroove - centralGroove

  // The temporal area hangs lower, while the rear narrows and slopes upward.
  const temporalLobe = x * Math.exp(
    -(((y + 0.53) / 0.34) ** 2 + ((z - 0.14) / 0.52) ** 2),
  )
  const width = 1.22 + 0.14 * z - 0.16 * z * z + 0.11 * y
  const length = 1.59 + 0.08 * z + 0.045 * y
  const height = y < 0 ? 0.72 : 0.98
  const cleft = 0.059 + 0.048 * z * z

  return {
    x: side * (cleft + x * (width + relief) + 0.13 * temporalLobe),
    y: y * (height + relief) - 0.16 * temporalLobe + 0.10 * Math.min(0, z) ** 2,
    z: z * (length + relief) - 0.12 * Math.min(0, y),
  }
}

function connectNeighbors(points: Point[], offset: number, edges: number[]) {
  const cells = new Map<string, number[]>()
  const bucket = (coordinate: number) => Math.floor(coordinate / connectionRadius)
  const cellKey = (x: number, y: number, z: number) => `${x},${y},${z}`

  for (const [index, point] of points.entries()) {
    const key = cellKey(bucket(point.x), bucket(point.y), bucket(point.z))
    const cell = cells.get(key)

    if (cell) {
      cell.push(index)
    } else {
      cells.set(key, [index])
    }
  }

  const connected = new Set<number>()

  for (const [index, point] of points.entries()) {
    const cx = bucket(point.x)
    const cy = bucket(point.y)
    const cz = bucket(point.z)
    const candidates: { index: number; distanceSquared: number }[] = []

    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let y = cy - 1; y <= cy + 1; y++) {
        for (let z = cz - 1; z <= cz + 1; z++) {
          for (const neighbor of cells.get(cellKey(x, y, z)) ?? []) {
            if (neighbor === index) continue

            const other = points[neighbor]
            const distanceSquared =
              (point.x - other.x) ** 2 + (point.y - other.y) ** 2 + (point.z - other.z) ** 2

            if (distanceSquared < connectionRadius ** 2) {
              candidates.push({ index: neighbor, distanceSquared })
            }
          }
        }
      }
    }

    candidates.sort((a, b) => a.distanceSquared - b.distanceSquared)

    // Keep the graph open so light and dark gaps remain visible through the volume.
    const neighborCount = index % 5 === 0 ? 3 : 2

    for (const { index: neighbor } of candidates.slice(0, neighborCount)) {
      const first = Math.min(index, neighbor)
      const second = Math.max(index, neighbor)
      const key = first * points.length + second

      if (!connected.has(key)) {
        connected.add(key)
        edges.push(first + offset, second + offset)
      }
    }
  }
}

export function createBrainGeometry() {
  const positions = new Float32Array(2 * pointsPerHemisphere * 3)
  const edges: number[] = []
  let offset = 0

  for (const side of [-1, 1]) {
    const points: Point[] = []

    for (let index = 0; index < pointsPerHemisphere; index++) {
      // The golden angle distributes samples over each convex cortical envelope.
      // A small deterministic jitter keeps the eye from following the spiral.
      const jitter = 0.42 * Math.sin(12.9898 * index + side)
      const x = (index + 0.5 + jitter) / pointsPerHemisphere
      const radius = Math.sqrt(1 - x * x)
      const angle = index * goldenAngle + 0.068 * Math.sin(index * 78.233) + side
      const point = corticalSurface(
        { x, y: radius * Math.cos(angle), z: radius * Math.sin(angle) },
        side,
      )

      points.push(point)
      positions.set([point.x, point.y, point.z], 3 * (index + offset))
    }

    connectNeighbors(points, offset, edges)
    offset += points.length
  }

  return { positions, edges: Uint32Array.from(edges) }
}
