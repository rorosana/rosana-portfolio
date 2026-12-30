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
  DynamicDrawUsage,
  MathUtils,
  Matrix4,
  Raycaster,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import type { Group, PerspectiveCamera, ShaderMaterial } from 'three'
import { CortexLoader, cortexUrl, readCortex } from './geometry'
import { computeFolds } from './folds'
import { networkFragment, networkVertex } from './network'
import { createPyramids } from './pyramids'
import styles from './BrainScene.module.css'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const nodeDefines = { NODE: 1 }

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches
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
  const pointsMaterial = useRef<ShaderMaterial>(null)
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
    const folds = new BufferAttribute(computeFolds(positions, faces, normals), 1)
    const shade = new BufferAttribute(new Float32Array(normals.count), 1)
    for (let i = 0; i < normals.count; i++) {
      const light = normals.getX(i) * 0.62 + normals.getY(i) * 0.75 + normals.getZ(i) * 0.23
      shade.setX(i, 0.055 + 0.945 * MathUtils.smoothstep(light, -0.25, 1))
    }

    // Keep short paths on the same bank and thin out the regular triangles.
    let used = 0
    const n = new Vector3()
    const neighbor = new Vector3()
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i]
      const b = edges[i + 1]
      const alignment = n.fromBufferAttribute(normals, a).dot(neighbor.fromBufferAttribute(normals, b))
      if (alignment < 0.6 || Math.max(folds.getX(a), folds.getX(b)) > 0.76) continue
      const sample = (Math.imul(a, 374761393) ^ Math.imul(b, 668265263)) >>> 0
      if (sample / 2 ** 32 > 0.48 + 0.25 * alignment) continue
      edges[used++] = a
      edges[used++] = b
    }

    function networkGeometry() {
      return new BufferGeometry()
        .setAttribute('position', vertices)
        .setAttribute('normal', normals)
        .setAttribute('fold', folds)
        .setAttribute('shade', shade)
    }

    const twinkle = new BufferAttribute(new Float32Array(vertices.count * 4), 4)
    for (let i = 0; i < vertices.count; i++) {
      const period = 2 + Math.random() * 3
      const intensity = Math.random() < 0.055 ? 0.9 + Math.random() * 0.1 : Math.random() * 0.04
      const paletteIndex = Math.imul(i, 2654435761) >>> 30
      twinkle.setXYZW(i, Math.random() * Math.PI * 2, Math.PI * 2 / period, intensity, paletteIndex)
    }

    return {
      rest: positions,
      animated,
      vertices,
      pyramids: createPyramids(vertices, faces, folds),
      surface,
      dots: networkGeometry().setAttribute('twinkle', twinkle),
      connections: networkGeometry().setIndex(new BufferAttribute(edges.subarray(0, used), 1)),
    }
  }, [data])
  const motion = useMemo(() => ({
    time: 0,
    raycaster: new Raycaster(),
    inverseWorld: new Matrix4(),
    probe: new Vector3(),
    target: new Vector3(),
    center: new Vector3(),
    hover: new Vector4(0, 0, 0, 0),
    lastPointer: new Vector2(),
    tracking: false,

  }), [])

  const viewport = useThree(state => state.viewport)
  const uniforms = useMemo(() => ({
    hover: { value: motion.hover },
    viewportHeight: { value: size.height * viewport.dpr },
  }), [motion, size.height, viewport.dpr])
  const pointUniforms = useMemo(() => ({ ...uniforms, seconds: { value: 0 } }), [uniforms])

  useEffect(() => () => {
    mesh.pyramids.dispose()
    mesh.dots.dispose()
    mesh.connections.dispose()
    mesh.surface.dispose()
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
      motion.hover.w = 0
      motion.tracking = false
      mesh.pyramids.reset()
    }

    invalidate()
  }, [invalidate, mesh, motion, reducedMotion])

  useFrame((_, delta) => {
    if (!group.current || reducedMotion) return

    const dt = Math.min(delta, 0.05)
    motion.time += dt
    if (pointsMaterial.current) pointsMaterial.current.uniforms.seconds.value = motion.time
    const time = motion.time * 0.05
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
      hitStrength = mesh.pyramids.locate(ray, target)
      if (hitStrength > 0) {
        if (motion.hover.w < 0.02) center.copy(target)
        center.lerp(target, 1 - Math.exp(-30 * dt))
      }
    }

    const strength = MathUtils.damp(motion.hover.w, hitStrength, 8, dt)
    motion.hover.set(center.x, center.y, center.z, strength)
    const moved = !motion.tracking || !motion.lastPointer.equals(position)
    motion.lastPointer.copy(position)
    motion.tracking = active
    const amplitude = 0.01 * (1 - Math.exp(-motion.time * 2))
    const ripple = 0.01

    for (let index = 0; index < rest.length; index += 3) {
      const x = rest[index]
      const y = rest[index + 1]
      const z = rest[index + 2]
      // Broad waves keep nearby samples in phase across each fold.
      animated[index] = x + amplitude * 0.016 * Math.sin(time * 1.15 + ripple * (z * 0.55 + y * 0.2))
      animated[index + 1] = y + amplitude * 0.019 * Math.sin(time * 1.02 + ripple * (x * 0.45 + z * 0.3))
      animated[index + 2] = z + amplitude * 0.015 * Math.sin(time * 0.93 + ripple * (y * 0.4 + x * 0.2))
    }

    vertices.needsUpdate = true
    mesh.pyramids.update(raycaster.ray, target, hitStrength > 0, moved, dt)
  })

  return (
    <group ref={group}>
      {/* Only the network writes color. The cortex hides rear samples. */}
      <mesh geometry={mesh.surface} frustumCulled={false}>
        <meshBasicMaterial colorWrite={false} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={2} />
      </mesh>
      {/* Both draw calls share the animated vertices. The index connects neighbors. */}
      <lineSegments frustumCulled={false} renderOrder={1}>
        <primitive object={mesh.connections} attach="geometry" />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={networkVertex}
          fragmentShader={networkFragment}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
      <points frustumCulled={false} renderOrder={2}>
        <primitive object={mesh.dots} attach="geometry" />
        <shaderMaterial
          ref={pointsMaterial}
          defines={nodeDefines}
          uniforms={pointUniforms}
          vertexShader={networkVertex}
          fragmentShader={networkFragment}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </points>
      {mesh.pyramids.wires.map(({ lines }) => <primitive key={lines.uuid} object={lines} />)}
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

    const canvas = event.currentTarget.querySelector('canvas')
    const bounds = (canvas ?? event.currentTarget).getBoundingClientRect()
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
            <Suspense fallback={null}>
              <BrainModel pointer={pointer} reducedMotion={reducedMotion} />
            </Suspense>
          </Canvas>
        </div>
      </SceneBoundary>
    </div>
  )
}
