import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import {
  Component,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'
import type { PointerEvent, ReactNode, RefObject } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DynamicDrawUsage,
  LinearFilter,
  MathUtils,
  Matrix4,
  Raycaster,
  Vector2,
  Vector3,
} from 'three'
import type { Group, PerspectiveCamera } from 'three'
import { CortexLoader, cortexUrl, readCortex } from './geometry'
import styles from './BrainScene.module.css'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const influenceRadius = 0.71

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches
}

function createPointTexture() {
  const size = 24
  const pixels = new Uint8Array(size * size * 4)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const radius = Math.hypot((2 * x + 1) / size - 1, (2 * y + 1) / size - 1)
      const value = Math.round(255 * (1 - MathUtils.smoothstep(radius, 0.46, 0.97)))
      pixels.set([value, value, value, 255], (y * size + x) * 4)
    }
  }

  const texture = new DataTexture(pixels, size, size)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

type PointerState = {
  active: boolean
  position: Vector2
}

type BrainModelProps = {
  pointer: RefObject<PointerState>
  reducedMotion: boolean
}

function BrainModel({ pointer, reducedMotion }: BrainModelProps) {
  const group = useRef<Group>(null)
  const { camera, size, invalidate } = useThree()
  const data = useLoader(CortexLoader, cortexUrl)
  const mesh = useMemo(() => {
    const { positions, faces, edges } = readCortex(data)
    const animated = positions.slice()
    const vertices = new BufferAttribute(animated, 3).setUsage(DynamicDrawUsage)
    const surface = new BufferGeometry()
      .setAttribute('position', vertices)
      .setIndex(new BufferAttribute(faces, 1))
    surface.computeVertexNormals()
    // Soft directional shading on the network makes the cortical relief readable.
    const normals = surface.getAttribute('normal')
    const colors = new Float32Array(animated.length)
    for (let i = 0; i < normals.count; i++) {
      const light = normals.getX(i) * 0.62 + normals.getY(i) * 0.75 + normals.getZ(i) * 0.23
      const brightness = 0.055 + 0.945 * MathUtils.smoothstep(light, -0.25, 1)
      colors.fill(brightness, i * 3, i * 3 + 3)
    }
    const color = new BufferAttribute(colors, 3)

    return {
      rest: positions,
      animated,
      vertices,
      surface,
      dots: new BufferGeometry().setAttribute('position', vertices).setAttribute('color', color),
      connections: new BufferGeometry()
        .setAttribute('position', vertices)
        .setAttribute('color', color)
        .setIndex(new BufferAttribute(edges, 1)),
      pointTexture: createPointTexture(),
    }
  }, [data])
  const motion = useMemo(() => ({
    time: 0,
    raycaster: new Raycaster(),
    inverseWorld: new Matrix4(),
    probe: new Vector3(),
    target: new Vector3(),
    center: new Vector3(),
    strength: 0,
  }), [])

  useEffect(() => () => {
    mesh.dots.dispose()
    mesh.connections.dispose()
    mesh.surface.dispose()
    mesh.pointTexture.dispose()
  }, [mesh])

  useLayoutEffect(() => {
    if (size.height === 0) return

    const perspective = camera as PerspectiveCamera
    perspective.zoom = Math.min(1.22, (size.width / size.height) * 1.06)
    perspective.updateProjectionMatrix()
    invalidate()
  }, [camera, size.height, size.width, invalidate])

  useLayoutEffect(() => {
    if (reducedMotion) {
      group.current?.rotation.set(0, 0, 0)
      mesh.animated.set(mesh.rest)
      mesh.vertices.needsUpdate = true
      motion.strength = 0
    }

    invalidate()
  }, [invalidate, mesh, motion, reducedMotion])

  useFrame((_, delta) => {
    if (!group.current || reducedMotion) return

    const dt = Math.min(delta, 0.05)
    motion.time += dt
    const time = motion.time
    const { active, position } = pointer.current
    const brain = group.current
    const { center, inverseWorld, probe, raycaster, target } = motion
    let nearCortex = false
    if (active) {
      raycaster.setFromCamera(position, camera)
      const { origin, direction } = raycaster.ray
      // Test a stationary envelope so turning the brain cannot cancel its own hover.
      if (direction.x < 0) {
        raycaster.ray.at(-origin.x / direction.x, probe)
        nearCortex = (probe.y / 1.48) ** 2 + (probe.z / 1.98) ** 2 < 1
      }
    }

    brain.rotation.y = MathUtils.damp(
      brain.rotation.y,
      nearCortex ? 0.69 + MathUtils.clamp(position.x, -1, 1) * 0.16 : 0,
      4,
      dt,
    )
    brain.rotation.z = MathUtils.damp(
      brain.rotation.z,
      nearCortex ? -0.30 - MathUtils.clamp(position.y, -1, 1) * 0.10 : 0,
      4,
      dt,
    )

    const { rest, animated, vertices } = mesh
    let hitStrength = 0

    if (active) {
      brain.updateWorldMatrix(true, false)
      const ray = raycaster.ray.applyMatrix4(inverseWorld.copy(brain.matrixWorld).invert())
      let closestScore = Number.POSITIVE_INFINITY

      // Depth breaks ties so deformation follows the visible side of the brain.
      for (let index = 0; index < rest.length; index += 3) {
        probe.fromArray(rest, index)
        const distance = ray.distanceSqToPoint(probe)
        if (distance > 0.44 ** 2) continue

        const score = distance + 0.032 * probe.distanceTo(ray.origin)
        if (score < closestScore) {
          closestScore = score
          target.copy(probe)
          hitStrength = 1 - MathUtils.smoothstep(Math.sqrt(distance), 0.08, 0.44)
        }
      }

      if (hitStrength > 0) {
        if (motion.strength < 0.02) center.copy(target)
        center.lerp(target, 1 - Math.exp(-12 * dt))
      }
    }

    motion.strength = MathUtils.damp(motion.strength, hitStrength, 8, dt)
    const relaxation = 1 - Math.exp(-10 * dt)

    for (let index = 0; index < rest.length; index += 3) {
      const x = rest[index]
      const y = rest[index + 1]
      const z = rest[index + 2]
      const dx = x - center.x
      const dy = y - center.y
      const dz = z - center.z
      const radialDistance = (dx * dx + dy * dy + dz * dz) / (influenceRadius * influenceRadius)
      const influence = motion.strength * Math.max(0, 1 - radialDistance) ** 2
      const nextX = x + 0.016 * Math.sin(time * 1.15 + z * 2.45 + y) + influence * dx * 0.78
      const nextY = y + 0.019 * Math.sin(time * 1.02 + x * 2.1 + z * 1.5) + influence * (dy * 0.78 + 0.09)
      const nextZ = z + 0.015 * Math.sin(time * 0.93 + y * 1.9 + x) + influence * (dz * 0.78 + 0.10)

      animated[index] += (nextX - animated[index]) * relaxation
      animated[index + 1] += (nextY - animated[index + 1]) * relaxation
      animated[index + 2] += (nextZ - animated[index + 2]) * relaxation
    }

    vertices.needsUpdate = true
  })

  return (
    <group ref={group}>
      {/* Write only depth so the front cortex hides the network behind it. */}
      <mesh geometry={mesh.surface} frustumCulled={false}>
        <meshBasicMaterial colorWrite={false} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={2} />
      </mesh>
      {/* Both draw calls share the animated vertices. The index connects neighbors. */}
      <lineSegments frustumCulled={false} renderOrder={1}>
        <primitive object={mesh.connections} attach="geometry" />
        <lineBasicMaterial
          color="#ede2cf"
          vertexColors
          transparent
          opacity={0.23}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
      <points frustumCulled={false} renderOrder={2}>
        <primitive object={mesh.dots} attach="geometry" />
        <pointsMaterial
          color="#fff4e3"
          vertexColors
          size={0.044}
          alphaMap={mesh.pointTexture}
          alphaTest={0.1}
          transparent
          opacity={0.96}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  )
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed
      ? <p className={styles.fallback}>The 3D preview is unavailable in this browser.</p>
      : this.props.children
  }
}

export default function BrainScene() {
  const pointer = useRef<PointerState>({ active: false, position: new Vector2() })
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, getReducedMotion, () => true)

  function updatePointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' && !event.isPrimary) return

    const bounds = event.currentTarget.getBoundingClientRect()
    pointer.current.position.set(
      (event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2,
    )
    pointer.current.active = true
  }

  function releasePointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' && !event.isPrimary) return
    pointer.current.active = false
  }

  return (
    <div
      className={styles.scene}
      onPointerDown={updatePointer}
      onPointerMove={updatePointer}
      onPointerLeave={releasePointer}
      onPointerCancel={releasePointer}
      onLostPointerCapture={releasePointer}
      onPointerUp={(event) => {
        if (event.pointerType !== 'mouse') releasePointer(event)
      }}
    >
      <SceneBoundary>
        <div className={styles.canvas} role="img" aria-label="Point-and-line sculpture of two cerebral hemispheres">
          <Canvas
            camera={{ position: [7.6, 0, 0], fov: 36, near: 0.1, far: 20 }}
            dpr={[1, 1.75]}
            frameloop={reducedMotion ? 'demand' : 'always'}
            fallback={<p className={styles.fallback}>The 3D preview is unavailable in this browser.</p>}
          >
            <fog attach="fog" args={['#09090b', 6.4, 10.1]} />
            <Suspense fallback={null}>
              <BrainModel pointer={pointer} reducedMotion={reducedMotion} />
            </Suspense>
          </Canvas>
        </div>
      </SceneBoundary>
    </div>
  )
}
