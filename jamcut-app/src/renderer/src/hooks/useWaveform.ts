import { useRef, useEffect, useCallback } from 'react'
import type { WaveformData } from '../types'

interface UseWaveformOptions {
  waveform: WaveformData | null
  progress: number       // 0-1, playhead position
  segments?: Array<{ pctStart: number; pctEnd: number; type: 'selected' | 'candidate' | 'manual' }>
}

export function useWaveform(canvasRef: React.RefObject<HTMLCanvasElement | null>, opts: UseWaveformOptions) {
  const animRef = useRef<number>(0)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const W = canvas.offsetWidth
    const H = canvas.offsetHeight
    if (W === 0 || H === 0) return

    // Resize only when needed
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.scale(dpr, dpr)
    }

    ctx.clearRect(0, 0, W, H)

    if (!opts.waveform) {
      // skeleton state
      ctx.fillStyle = 'rgba(255,255,255,0.04)'
      const bW = 2, gap = 3
      const count = Math.floor(W / (bW + gap))
      const mid = H / 2
      for (let i = 0; i < count; i++) {
        const h = 4 + Math.random() * 8
        ctx.fillRect(i * (bW + gap), mid - h / 2, bW, h)
      }
      return
    }

    const { samples, duration } = opts.waveform
    const totalSamples = samples.length
    const mid = H / 2

    // How many samples per pixel
    const samplesPerPx = totalSamples / W

    // Gain: 합주 녹음은 피크가 1.0보다 한참 낮아서 시각적으로 묻힘 — 부스트 후 클램프
    const GAIN = 3.5

    for (let px = 0; px < W; px++) {
      const startI = Math.floor(px * samplesPerPx)
      const endI = Math.min(totalSamples - 1, Math.floor((px + 1) * samplesPerPx))

      // Min/max envelope for this pixel column
      let max = 0
      for (let i = startI; i <= endI; i++) {
        const v = Math.abs(samples[i] ?? 0)
        if (v > max) max = v
      }

      const amp = Math.min(1, Math.max(0.01, max * GAIN))
      const barH = Math.max(1, amp * H * 0.88)

      const pct = px / W
      let color: string

      if (pct < opts.progress) {
        // played — accent blue
        color = `rgba(74,124,246,${0.5 + amp * 0.5})`
      } else if (duration > 0) {
        // check if in a segment zone for color tinting
        const inCandidate = opts.segments?.some(
          s => s.type === 'candidate' && pct >= s.pctStart && pct <= s.pctEnd
        )
        const inSelected = opts.segments?.some(
          s => (s.type === 'selected' || s.type === 'manual') && pct >= s.pctStart && pct <= s.pctEnd
        )
        if (inSelected) {
          color = `rgba(16,185,129,${0.25 + amp * 0.4})`
        } else if (inCandidate) {
          color = `rgba(245,158,11,${0.2 + amp * 0.35})`
        } else {
          color = `rgba(148,163,184,${0.1 + amp * 0.18})`
        }
      } else {
        color = `rgba(148,163,184,${0.1 + amp * 0.18})`
      }

      ctx.fillStyle = color
      ctx.fillRect(px, mid - barH / 2, 2, barH)
    }
  }, [canvasRef, opts.waveform, opts.progress, opts.segments])

  // Redraw when deps change
  useEffect(() => {
    cancelAnimationFrame(animRef.current)
    animRef.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(animRef.current)
  }, [draw])

  // Handle resize
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(animRef.current)
      animRef.current = requestAnimationFrame(draw)
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [canvasRef, draw])
}
