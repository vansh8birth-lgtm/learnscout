import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

interface FireworksOverlayProps {
  /** Increment to replay the short burst sequence. */
  run?: number
}

interface BurstSeed {
  at: number
  x: number
  y: number
  colors: string[]
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
  color: string
}

const TOTAL_MS = 2500
const MAX_PARTICLES = 90
const PARTICLES_PER_BURST = 28
const GOLD = '#f5d061'
const AMBER = '#d4af37'
const WARM_AMBER = '#f59e0b'
const CRIMSON = '#ef4444'
const DEEP_CRIMSON = '#b91c1c'

const BURSTS: BurstSeed[] = [
  { at: 0, x: 0.24, y: 0.24, colors: [GOLD, AMBER, '#fff1b8'] },
  { at: 650, x: 0.76, y: 0.2, colors: [CRIMSON, WARM_AMBER, GOLD] },
  { at: 1300, x: 0.5, y: 0.16, colors: [GOLD, AMBER, CRIMSON, DEEP_CRIMSON] },
]

export function FireworksOverlay({ run = 0 }: FireworksOverlayProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const clear = (): void => {
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, canvas.width, canvas.height)
    }

    if (reducedMotion) {
      clear()
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    let width = window.innerWidth
    let height = window.innerHeight
    let particles: Particle[] = []
    let frameId = 0
    let started = false
    let startTime = 0
    let lastTime = 0
    let paused = false
    let pausedAt = 0
    let pausedTotal = 0
    let finished = false
    const spawned = BURSTS.map(() => false)

    const resize = (): void => {
      width = Math.max(1, window.innerWidth)
      height = Math.max(1, window.innerHeight)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, width, height)
    }

    const spawnBurst = (seed: BurstSeed): void => {
      const originX = width * seed.x
      const originY = height * seed.y
      const scale = Math.min(1.15, Math.max(0.72, Math.min(width, height) / 760))
      for (let index = 0; index < PARTICLES_PER_BURST; index += 1) {
        if (particles.length >= MAX_PARTICLES) particles.shift()
        const angle = (Math.PI * 2 * index) / PARTICLES_PER_BURST + Math.random() * 0.32
        const speed = (95 + Math.random() * 185) * scale
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          life: 0.72 + Math.random() * 0.34,
          size: 1.3 + Math.random() * 1.8,
          color: seed.colors[index % seed.colors.length] ?? GOLD,
        })
      }
    }

    const frame = (now: number): void => {
      if (paused || finished) return
      if (!started) {
        started = true
        startTime = now
        lastTime = now
      }

      const elapsed = now - startTime - pausedTotal
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05)
      lastTime = now

      if (elapsed >= TOTAL_MS) {
        finished = true
        particles = []
        clear()
        return
      }

      BURSTS.forEach((seed, index) => {
        if (!spawned[index] && elapsed >= seed.at) {
          spawned[index] = true
          spawnBurst(seed)
        }
      })

      for (const particle of particles) {
        particle.age += dt
        particle.vy += 175 * dt
        particle.vx *= Math.pow(0.988, dt * 60)
        particle.vy *= Math.pow(0.992, dt * 60)
        particle.x += particle.vx * dt
        particle.y += particle.vy * dt
      }
      if (particles.length > 0) {
        particles = particles.filter(
          (particle) =>
            particle.age < particle.life &&
            particle.x > -40 &&
            particle.x < width + 40 &&
            particle.y > -40 &&
            particle.y < height + 40,
        )
      }

      context.clearRect(0, 0, width, height)
      context.save()
      context.globalCompositeOperation = 'lighter'
      for (const particle of particles) {
        const progress = particle.age / particle.life
        const alpha = Math.max(0, 1 - progress * progress)
        if (alpha <= 0) continue
        context.globalAlpha = alpha
        context.fillStyle = particle.color
        context.beginPath()
        context.arc(particle.x, particle.y, particle.size * (0.55 + alpha * 0.55), 0, Math.PI * 2)
        context.fill()
      }
      context.restore()
      frameId = window.requestAnimationFrame(frame)
    }

    const onVisibilityChange = (): void => {
      if (document.hidden) {
        if (frameId) {
          window.cancelAnimationFrame(frameId)
          frameId = 0
        }
        if (!paused) {
          paused = true
          pausedAt = performance.now()
        }
        return
      }

      if (paused && !finished) {
        paused = false
        pausedTotal += performance.now() - pausedAt
        lastTime = performance.now()
        if (started) {
          frameId = window.requestAnimationFrame(frame)
        }
      }
    }

    resize()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibilityChange)

    if (document.hidden) {
      paused = true
      pausedAt = performance.now()
    } else {
      frameId = window.requestAnimationFrame(frame)
    }

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      clear()
    }
  }, [run, reducedMotion])

  return <canvas ref={canvasRef} className="ny-fireworks-canvas" aria-hidden="true" />
}
