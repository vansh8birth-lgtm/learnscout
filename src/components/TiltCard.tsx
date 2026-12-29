import { useCallback, useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { NEW_YEAR_THEME_ENABLED, NEW_YEAR_THEME_ID } from '@/services/theme'

interface TiltCardProps {
  children: ReactNode
  className?: string
}

const MAX_TILT_DEG = 4

/**
 * Pointer-only 3D tilt for desktop mice. Touch devices and reduced-motion
 * users never receive a transform; updates are coalesced into one rAF.
 */
export function TiltCard({ children, className = '' }: TiltCardProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const frameRef = useRef<number | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  const reset = useCallback((): void => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    if (ref.current) ref.current.style.transform = ''
  }, [])

  useEffect(() => {
    if (reducedMotion) reset()
    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }
  }, [reducedMotion, reset])

  const canTilt = (): boolean => {
    if (!NEW_YEAR_THEME_ENABLED || reducedMotion) return false
    if (document.documentElement.getAttribute('data-theme') !== NEW_YEAR_THEME_ID) return false
    return window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType !== 'mouse' || !canTilt()) return
    const element = ref.current
    if (!element) return

    const rect = element.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const relativeX = (event.clientX - rect.left) / rect.width - 0.5
    const relativeY = (event.clientY - rect.top) / rect.height - 0.5
    const rotateY = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, relativeX * MAX_TILT_DEG * 2))
    const rotateX = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, -relativeY * MAX_TILT_DEG * 2))

    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null
      if (!ref.current) return
      ref.current.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`
    })
  }

  return (
    <div
      ref={ref}
      className={`ny-tilt ${className}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
      onMouseLeave={reset}
    >
      {children}
    </div>
  )
}
