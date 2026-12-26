import { useState, useEffect, useRef, useCallback, useId } from 'react'
import type { Project, Segment } from '../types'
import { useWaveform } from '../hooks/useWaveform'
import { isSegmentTooShort, toVideoFileUrl } from '../lib/editor-utils'
import styles from './Editor.module.css'

interface Props {
  project: Project
  onProjectChange: (p: Project) => void
}

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtTime(sec: number): string {
  if (!isFinite(sec)) return '0:00.0'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}

function fmtShort(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v))
}

// 창 가장자리에서 우클릭해도 메뉴가 잘리지 않도록 확보할 크기 (px)
const CONTEXT_MENU_WIDTH = 130
const CONTEXT_MENU_HEIGHT = 90

// ── Editor ───────────────────────────────────────────────────────────────────

export default function Editor({ project, onProjectChange }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null)

  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(project.waveformData?.duration ?? 0)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)

  // In-point scratch state (while user is marking a new segment)
  const [pendingIn, setPendingIn] = useState<number | null>(null)

  // Which segment is selected in the list
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // 내보내기 모달 대상 구간 (null이면 모달 닫힘)
  const [exportTargets, setExportTargets] = useState<Segment[] | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [logEntries, setLogEntries] = useState<Array<{ timestamp: string; command: string; stderr: string; exitCode: number | null }>>([])

  // 자동 분석 상태
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisPct, setAnalysisPct] = useState(0)
  const removeAnalysisProgressRef = useRef<(() => void) | null>(null)

  // unmount 시 progress 구독 해제 + 늦게 도착한 분석 결과 무시
  const mountedRef = useRef(false)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      removeAnalysisProgressRef.current?.()
    }
  }, [])

  // 반복 재생 상태
  const [loopSegmentId, setLoopSegmentId] = useState<string | null>(null)
  const loopSegmentRef = useRef<Segment | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; segmentId: string } | null>(null)

  // loopSegmentRef를 항상 최신 상태로 유지 (timeupdate 클로저에서 안전하게 읽기 위해)
  useEffect(() => {
    loopSegmentRef.current = loopSegmentId
      ? project.segments.find(s => s.id === loopSegmentId) ?? null
      : null
  }, [loopSegmentId, project.segments])

  // 컨텍스트 메뉴 외부 클릭 시 닫기
  useEffect(() => {
    if (!contextMenu) return
    const handler = () => setContextMenu(null)
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [contextMenu])

  // ── auto-save debounce ────────────────────────────────────────────────────
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>()

  const handleProjectChange = useCallback((updated: Project) => {
    onProjectChange(updated)

    if (!updated.workspacePath) return
    clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = setTimeout(() => {
      const api = (window as any).jamcut
      api.saveProject({
        workspacePath: updated.workspacePath,
        sourceVideo: updated.sourceVideo,
        segments: updated.segments
      })
    }, 1000)
  }, [onProjectChange])

  const videoSrc = project.sourceVideo

  // ── video events ──────────────────────────────────────────────────────────
  useEffect(() => {
    const v = videoRef.current
    if (!v) return

    const onTimeUpdate = () => {
      const t = v.currentTime
      setCurrentTime(t)
      const loop = loopSegmentRef.current
      if (loop && loop.end > 0 && t >= loop.end) {
        v.currentTime = loop.start
      }
    }
    const onDurationChange = () => {
      if (isFinite(v.duration)) setDuration(v.duration)
    }
    const onEnded = () => setPlaying(false)
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    v.addEventListener('timeupdate', onTimeUpdate)
    v.addEventListener('durationchange', onDurationChange)
    v.addEventListener('ended', onEnded)
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    return () => {
      v.removeEventListener('timeupdate', onTimeUpdate)
      v.removeEventListener('durationchange', onDurationChange)
      v.removeEventListener('ended', onEnded)
      v.removeEventListener('play', onPlay)
      v.removeEventListener('pause', onPause)
    }
  }, [])

  // ── playback rate ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = playbackRate
  }, [playbackRate])

  // ── volume ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.volume = isMuted ? 0 : volume
  }, [volume, isMuted])

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value)
    setVolume(v)
    if (v > 0) setIsMuted(false)
  }, [])

  const toggleMute = useCallback(() => {
    setIsMuted(prev => !prev)
  }, [])

  // ── segment helpers ───────────────────────────────────────────────────────
  const uid = useId()
  const uidCounter = useRef(0)
  // 불러온 구간의 id는 이전 세션의 useId 값과 같을 수 있으므로 겹치면 건너뛴다
  const nextId = () => {
    let id: string
    do {
      id = `${uid}-${++uidCounter.current}`
    } while (project.segments.some(s => s.id === id))
    return id
  }

  const addSegment = useCallback((start: number, end: number) => {
    if (isSegmentTooShort(start, end)) return
    const [a, b] = start <= end ? [start, end] : [end, start]
    const newSeg: Segment = {
      id: nextId(),
      start: a,
      end: b,
      source: 'manual',
      exportSelected: true
    }
    handleProjectChange({
      ...project,
      segments: [...project.segments, newSeg]
        .sort((x, y) => x.start - y.start)
    })
    setSelectedId(newSeg.id)
    setPendingIn(null)
  }, [project, handleProjectChange])

  const removeSegment = useCallback((id: string) => {
    handleProjectChange({
      ...project,
      segments: project.segments.filter(s => s.id !== id)
    })
    setSelectedId(prev => prev === id ? null : prev)
    setLoopSegmentId(prev => prev === id ? null : prev)
  }, [project, handleProjectChange])

  const updateSegment = useCallback((updated: Segment) => {
    handleProjectChange({
      ...project,
      segments: project.segments
        .map(s => s.id === updated.id ? updated : s)
        .sort((a, b) => a.start - b.start)
    })
  }, [project, handleProjectChange])

  // ── 자동 분석 ──────────────────────────────────────────────────────────────
  const handleAnalyze = useCallback(async () => {
    const api = (window as any).jamcut
    setAnalyzing(true)
    setAnalysisPct(0)

    const removeProgress = api.onAnalysisProgress((pct: number) => setAnalysisPct(pct))
    removeAnalysisProgressRef.current = removeProgress

    const videoPath = project.sourceVideo
    const result = await api.detectSegments(videoPath)

    removeProgress()
    // 분석 중 새 프로젝트로 넘어갔으면 이전 프로젝트로 화면이 되돌아가지 않게 한다
    if (!mountedRef.current) return
    removeAnalysisProgressRef.current = null
    setAnalyzing(false)

    if ('error' in result) {
      alert(`분석 실패: ${result.error}`)
      return
    }

    if (result.candidates.length === 0) {
      alert('후보 구간을 찾지 못했습니다.\n(30초 이상 비침묵 구간 없음)')
      return
    }

    // 기존 수동 세그먼트는 유지하고, 자동 후보 추가
    const newSegments: Segment[] = result.candidates.map((c: { start: number; end: number }) => ({
      id: nextId(),
      start: c.start,
      end: c.end,
      source: 'auto' as const,
      exportSelected: false
    }))

    handleProjectChange({
      ...project,
      segments: [...project.segments, ...newSegments].sort((a, b) => a.start - b.start)
    })
  }, [project, handleProjectChange])

  const seekTo = useCallback((t: number) => {
    const v = videoRef.current
    if (!v) return
    const clamped = clamp(t, 0, duration || Infinity)
    v.currentTime = clamped
    setCurrentTime(clamped)
  }, [duration])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (playing) v.pause()
    else v.play()
  }, [playing])

  // ── keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      switch (e.code) {
        case 'Space':
          e.preventDefault()
          togglePlay()
          break
        case 'KeyI':
          e.preventDefault()
          setPendingIn(currentTime)
          break
        case 'KeyO':
          e.preventDefault()
          if (pendingIn !== null) {
            addSegment(pendingIn, currentTime)
          }
          break
        case 'Enter':
          e.preventDefault()
          if (pendingIn !== null) {
            addSegment(pendingIn, currentTime)
          }
          break
        case 'Escape':
          e.preventDefault()
          setPendingIn(null)
          setLoopSegmentId(null)
          break
        case 'Delete':
        case 'Backspace':
          if (selectedId) {
            e.preventDefault()
            removeSegment(selectedId)
          }
          break
        case 'ArrowLeft':
          e.preventDefault()
          seekTo(currentTime - 5)
          break
        case 'ArrowRight':
          e.preventDefault()
          seekTo(currentTime + 5)
          break
        case 'KeyJ':
          e.preventDefault()
          setPlaybackRate(r => r > 0.5 ? +(r - 0.25).toFixed(2) : r)
          break
        case 'KeyL':
          e.preventDefault()
          setPlaybackRate(r => r < 2 ? +(r + 0.25).toFixed(2) : r)
          break
        case 'KeyK':
          e.preventDefault()
          setPlaybackRate(1)
          break
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [togglePlay, currentTime, pendingIn, selectedId, addSegment, removeSegment, seekTo])

  // ── waveform hook ─────────────────────────────────────────────────────────
  const waveSegments = project.segments.map(s => ({
    pctStart: s.start / (duration || 1),
    pctEnd: s.end / (duration || 1),
    type: (s.source === 'auto' && !s.exportSelected
      ? 'candidate'
      : s.exportSelected ? 'selected' : 'manual') as 'selected' | 'candidate' | 'manual'
  }))

  useWaveform(waveformCanvasRef, {
    waveform: project.waveformData,
    progress: duration > 0 ? currentTime / duration : 0,
    segments: waveSegments
  })

  const handleWaveformClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = (e.clientX - rect.left) / rect.width
    seekTo(pct * duration)
  }, [duration, seekTo])

  // ── derived values ────────────────────────────────────────────────────────
  const selectedSegment = project.segments.find(s => s.id === selectedId) ?? null
  const exportCount = project.segments.filter(s => s.exportSelected).length
  const totalExportDuration = project.segments
    .filter(s => s.exportSelected)
    .reduce((acc, s) => acc + (s.end - s.start), 0)

  const progress = duration > 0 ? currentTime / duration : 0
  const filename = project.sourceVideo.split(/[\\/]/).pop() ?? 'video'

  return (
    <div className={styles.root} data-testid="editor-root">
      {/* ── Top Bar ── */}
      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          <div className={styles.logoMark}>
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
              <path d="M3 7h8M7 3v8" stroke="white" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </div>
          <span className={styles.appName}>JamCut</span>
          <span className={styles.sep}>/</span>
          <span className={styles.filename} data-testid="editor-filename">{filename}</span>
        </div>

        <div className={styles.topCenter} />

        <div className={styles.topRight}>
          <button
            className={styles.logBtn}
            data-testid="log-btn"
            onClick={async () => {
              const api = (window as any).jamcut
              const result = await api.getLogs()
              setLogEntries(result.logs)
              setShowLogs(true)
            }}
            title="개발자 로그"
          >log</button>
          <button
            className={styles.exportBtn}
            data-testid="export-btn"
            onClick={() => setExportTargets(project.segments.filter(s => s.exportSelected))}
            disabled={exportCount === 0}
          >
            내보내기 ({exportCount})
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className={styles.body}>
        {/* ── Left Panel: Segment List ── */}
        <div className={styles.leftPanel}>
          <div className={styles.panelHeader}>
            <span>구간 목록</span>
            <div className={styles.panelHeaderRight}>
              <span className={styles.segCount}>{project.segments.length}</span>
              <button
                className={styles.analyzeBtn}
                data-testid="analyze-btn"
                onClick={handleAnalyze}
                disabled={analyzing}
                title="침묵 감지로 후보 구간 자동 생성 (30초 이상)"
              >
                {analyzing ? `${analysisPct}%` : '자동 분석'}
              </button>
            </div>
          </div>

          <div className={styles.segList}>
            {project.segments.length === 0 && (
              <div className={styles.emptyHint}>
                <div>I / O 키로</div>
                <div>구간을 추가하세요</div>
              </div>
            )}
            {project.segments.map((seg, i) => (
              <div
                key={seg.id}
                data-testid="segment-item"
                className={`${styles.segItem} ${seg.id === selectedId ? styles.segItemSelected : ''}`}
                onClick={() => {
                  setSelectedId(seg.id)
                  seekTo(seg.start)
                }}
              >
                <input
                  type="checkbox"
                  className={styles.segCheck}
                  checked={seg.exportSelected}
                  onClick={e => e.stopPropagation()}
                  onChange={e => updateSegment({ ...seg, exportSelected: e.target.checked })}
                />
                <div className={styles.segInfo}>
                  <div className={styles.segNum}>
                    #{i + 1}
                    {seg.source === 'auto' && (
                      <span className={styles.autoBadge}>자동</span>
                    )}
                  </div>
                  <div className={styles.segTimes}>
                    <span>{fmtShort(seg.start)}</span>
                    <span className={styles.segArrow}>→</span>
                    <span>{fmtShort(seg.end)}</span>
                  </div>
                  <div className={styles.segDur}>{fmtTime(seg.end - seg.start)}</div>
                </div>
                <button
                  className={styles.segDel}
                  data-testid="segment-delete-btn"
                  onClick={e => { e.stopPropagation(); removeSegment(seg.id) }}
                  title="삭제"
                >×</button>
              </div>
            ))}
          </div>
        </div>

        {/* ── Center: Video + Controls ── */}
        <div className={styles.center}>
          <div className={styles.videoWrap}>
            <video
              ref={videoRef}
              className={styles.video}
              src={toVideoFileUrl(videoSrc)}
              onClick={togglePlay}
            />
            {pendingIn !== null && (
              <div className={styles.inPointBadge}>
                IN: {fmtTime(pendingIn)}
              </div>
            )}
          </div>

          {/* Playback Bar */}
          <div className={styles.playbackBar}>
            <button className={styles.pbBtn} onClick={() => seekTo(currentTime - 5)} title="−5s">
              ⏪
            </button>
            <button className={styles.pbPlayBtn} data-testid="play-pause-btn" onClick={togglePlay}>
              {playing ? '⏸' : '▶'}
            </button>
            <button className={styles.pbBtn} onClick={() => seekTo(currentTime + 5)} title="+5s">
              ⏩
            </button>

            {/* Progress scrubber */}
            <div
              className={styles.scrubber}
              onClick={e => {
                const r = e.currentTarget.getBoundingClientRect()
                seekTo(((e.clientX - r.left) / r.width) * duration)
              }}
            >
              <div className={styles.scrubTrack}>
                <div className={styles.scrubFill} style={{ width: `${progress * 100}%` }} />
                <div className={styles.scrubHead} style={{ left: `${progress * 100}%` }} />
              </div>
            </div>

            <span className={styles.timeDisplay} data-testid="time-display">
              {fmtTime(currentTime)} / {fmtShort(duration)}
            </span>

            <div className={styles.rateControl}>
              <button
                className={styles.rateBtn}
                onClick={() => setPlaybackRate(r => r > 0.5 ? +(r - 0.25).toFixed(2) : r)}
              >−</button>
              <span className={styles.rateVal}>{playbackRate}x</span>
              <button
                className={styles.rateBtn}
                onClick={() => setPlaybackRate(r => r < 2 ? +(r + 0.25).toFixed(2) : r)}
              >+</button>
            </div>

            <div className={styles.volumeControl}>
              <button className={styles.muteButton} onClick={toggleMute} title="음소거">
                {isMuted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className={styles.volumeSlider}
                aria-label="Volume"
              />
            </div>
          </div>
        </div>

        {/* ── Right Panel: Selected Segment Detail ── */}
        <div className={styles.rightPanel}>
          {selectedSegment ? (
            <SegmentDetail
              segment={selectedSegment}
              duration={duration}
              onUpdate={updateSegment}
              onDelete={() => removeSegment(selectedSegment.id)}
              onJumpStart={() => seekTo(selectedSegment.start)}
              onJumpEnd={() => seekTo(selectedSegment.end)}
            />
          ) : (
            <div className={styles.noSel}>
              <div className={styles.noSelIcon}>✂</div>
              <div>구간을 선택하세요</div>
            </div>
          )}

          <div className={styles.exportSummary}>
            <div className={styles.summaryRow}>
              <span>선택 구간</span>
              <span className={styles.summaryVal}>{exportCount}개</span>
            </div>
            <div className={styles.summaryRow}>
              <span>총 길이</span>
              <span className={styles.summaryVal}>{fmtShort(totalExportDuration)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom: Waveform with overlays ── */}
      <div className={styles.bottom}>
        <div className={styles.waveformWrap}>
          {/* Segment blocks overlay */}
          {project.segments.map(seg => {
            const left = duration > 0 ? (seg.start / duration) * 100 : 0
            const width = duration > 0 ? ((seg.end - seg.start) / duration) * 100 : 0
            return (
              <div
                key={seg.id}
                data-testid="segment-block"
                className={`${styles.segBlock} ${
                  seg.source === 'auto' && !seg.exportSelected
                    ? styles.segBlockCandidate
                    : seg.exportSelected
                      ? styles.segBlockSelected
                      : styles.segBlockManual
                } ${seg.id === selectedId ? styles.segBlockActive : ''} ${seg.id === loopSegmentId ? styles.segBlockLoop : ''}`}
                style={{ left: `${left}%`, width: `${width}%` }}
                onClick={e => {
                  e.stopPropagation()
                  setSelectedId(seg.id)
                  seekTo(seg.start)
                }}
                onContextMenu={e => {
                  e.preventDefault()
                  e.stopPropagation()
                  setContextMenu({ x: e.clientX, y: e.clientY, segmentId: seg.id })
                }}
              />
            )
          })}

          {/* Pending in-point marker */}
          {pendingIn !== null && duration > 0 && (
            <div
              className={styles.inPointMarker}
              style={{ left: `${(pendingIn / duration) * 100}%` }}
            />
          )}

          {/* Playhead */}
          {duration > 0 && (
            <div
              className={styles.playhead}
              style={{ left: `${progress * 100}%` }}
            />
          )}

          {/* Waveform */}
          <canvas
            ref={waveformCanvasRef}
            className={styles.waveformCanvas}
            data-testid="waveform-canvas"
            onClick={handleWaveformClick}
          />
        </div>
      </div>

      {/* ── Export Modal ── */}
      {exportTargets && (
        <ExportModal
          segments={exportTargets}
          sourceVideo={project.sourceVideo}
          onClose={() => setExportTargets(null)}
        />
      )}

      {/* ── Segment Context Menu ── */}
      {contextMenu && (
        <div
          className={styles.contextMenu}
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - CONTEXT_MENU_WIDTH),
            top: Math.min(contextMenu.y, window.innerHeight - CONTEXT_MENU_HEIGHT)
          }}
          onClick={e => e.stopPropagation()}
        >
          {loopSegmentId === contextMenu.segmentId ? (
            <button
              className={styles.contextMenuItem}
              data-testid="loop-stop-btn"
              onClick={() => { setLoopSegmentId(null); setContextMenu(null) }}
            >
              ■ 반복 중지
            </button>
          ) : (
            <button
              className={styles.contextMenuItem}
              data-testid="loop-start-btn"
              onClick={() => {
                const seg = project.segments.find(s => s.id === contextMenu.segmentId)
                if (seg) {
                  setLoopSegmentId(seg.id)
                  setSelectedId(seg.id)
                  seekTo(seg.start)
                  videoRef.current?.play()
                }
                setContextMenu(null)
              }}
            >
              ↺ 반복 재생
            </button>
          )}
          <button
            className={styles.contextMenuItem}
            data-testid="segment-export-btn"
            onClick={() => {
              const seg = project.segments.find(s => s.id === contextMenu.segmentId)
              if (seg) {
                setSelectedId(seg.id)
                setExportTargets([seg])
              }
              setContextMenu(null)
            }}
          >
            ↓ 내보내기
          </button>
        </div>
      )}

      {/* ── Dev Log Modal ── */}
      {showLogs && (
        <div className={styles.modalOverlay} onClick={() => setShowLogs(false)}>
          <div className={styles.logModal} data-testid="log-modal" onClick={e => e.stopPropagation()}>
            <div className={styles.modalTitle}>
              개발자 로그
              <button className={styles.logCloseBtn} data-testid="log-modal-close" onClick={() => setShowLogs(false)}>×</button>
            </div>
            <div className={styles.logBody}>
              {logEntries.length === 0 && (
                <div className={styles.logEmpty}>아직 로그가 없습니다</div>
              )}
              {logEntries.slice().reverse().map((entry, i) => (
                <div key={i} className={styles.logEntry}>
                  <div className={styles.logHeader}>
                    <span className={styles.logTime}>{entry.timestamp.replace('T', ' ').slice(0, 19)}</span>
                    <span className={`${styles.logExit} ${entry.exitCode === 0 ? styles.logOk : styles.logFail}`}>
                      exit: {entry.exitCode ?? 'err'}
                    </span>
                  </div>
                  <div className={styles.logCmd}>{entry.command}</div>
                  {entry.stderr && (
                    <details className={styles.logStderr}>
                      <summary>stderr</summary>
                      <pre>{entry.stderr}</pre>
                    </details>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Timeline Ruler ────────────────────────────────────────────────────────────

// ── Segment Detail Panel ──────────────────────────────────────────────────────

interface DetailProps {
  segment: Segment
  duration: number
  onUpdate: (s: Segment) => void
  onDelete: () => void
  onJumpStart: () => void
  onJumpEnd: () => void
}

function SegmentDetail({ segment, duration, onUpdate, onDelete, onJumpStart, onJumpEnd }: DetailProps) {
  const parseTime = (v: string): number | null => {
    const parts = v.split(':')
    if (parts.length === 2) {
      const m = parseFloat(parts[0])
      const s = parseFloat(parts[1])
      if (!isNaN(m) && !isNaN(s)) return m * 60 + s
    }
    const n = parseFloat(v)
    return isNaN(n) ? null : n
  }

  return (
    <div className={styles.detail}>
      <div className={styles.detailHeader}>구간 상세</div>

      <div className={styles.detailField}>
        <label className={styles.fieldLabel}>시작</label>
        <div className={styles.fieldRow}>
          <input
            className={styles.timeInput}
            defaultValue={fmtShort(segment.start)}
            key={`s-${segment.id}`}
            onBlur={e => {
              const t = parseTime(e.target.value)
              if (t !== null && t < segment.end) onUpdate({ ...segment, start: clamp(t, 0, duration) })
              else e.target.value = fmtShort(segment.start)
            }}
          />
          <button className={styles.jumpBtn} onClick={onJumpStart} title="시작점으로 이동">↵</button>
        </div>
      </div>

      <div className={styles.detailField}>
        <label className={styles.fieldLabel}>끝</label>
        <div className={styles.fieldRow}>
          <input
            className={styles.timeInput}
            defaultValue={fmtShort(segment.end)}
            key={`e-${segment.id}`}
            onBlur={e => {
              const t = parseTime(e.target.value)
              if (t !== null && t > segment.start) onUpdate({ ...segment, end: clamp(t, 0, duration) })
              else e.target.value = fmtShort(segment.end)
            }}
          />
          <button className={styles.jumpBtn} onClick={onJumpEnd} title="끝점으로 이동">↵</button>
        </div>
      </div>

      <div className={styles.detailField}>
        <label className={styles.fieldLabel}>길이</label>
        <span className={styles.fieldMono}>{fmtTime(segment.end - segment.start)}</span>
      </div>

      <div className={styles.detailField}>
        <label className={styles.fieldLabel}>내보내기</label>
        <input
          type="checkbox"
          checked={segment.exportSelected}
          onChange={e => onUpdate({ ...segment, exportSelected: e.target.checked })}
        />
      </div>

      <button className={styles.delBtn} onClick={onDelete}>구간 삭제</button>
    </div>
  )
}

// ── Export Modal ──────────────────────────────────────────────────────────────

function ExportModal({ segments, sourceVideo, onClose }: {
  segments: Segment[]
  sourceVideo: string
  onClose: () => void
}) {
  const [phase, setPhase] = useState<'confirm' | 'working' | 'done'>('confirm')
  const [progress, setProgress] = useState(0)
  const [exportMode, setExportMode] = useState<'fast' | 'precise'>('fast')
  const [exportedCount, setExportedCount] = useState(0)

  const handleExport = async () => {
    setPhase('working')
    setExportedCount(segments.length)
    const api = (window as any).jamcut

    const removeProgress = api.onExportProgress((p: { current: number; total: number; phase: string }) => {
      const pct = Math.round((p.current / p.total) * 100)
      setProgress(pct)
    })

    const result = await api.exportHighlight({
      sourceVideo,
      segments: segments.map((s: Segment) => ({ start: s.start, end: s.end })),
      mode: exportMode
    })

    removeProgress()

    if ('error' in result) {
      setProgress(0)
      if (result.error === 'cancelled') {
        setPhase('confirm')
      } else {
        setPhase('confirm')
        alert(result.error)
      }
      return
    }

    setPhase('done')
  }

  const total = segments.reduce((a, s) => a + (s.end - s.start), 0)

  return (
    <div className={styles.modalOverlay} onClick={phase !== 'working' ? onClose : undefined}>
      <div className={styles.modal} data-testid="export-modal" onClick={e => e.stopPropagation()}>
        {phase === 'confirm' && (
          <>
            <div className={styles.modalTitle}>내보내기</div>
            <div className={styles.modalBody}>
              <div className={styles.summaryRow}>
                <span>구간 수</span>
                <span className={styles.summaryVal}>{segments.length}개</span>
              </div>
              <div className={styles.summaryRow}>
                <span>총 길이</span>
                <span className={styles.summaryVal}>{fmtShort(total)}</span>
              </div>
              <div className={styles.modeSelect}>
                <label className={`${styles.modeOption} ${exportMode === 'fast' ? styles.modeActive : ''}`} data-testid="export-mode-fast">
                  <input
                    type="radio"
                    name="exportMode"
                    checked={exportMode === 'fast'}
                    onChange={() => setExportMode('fast')}
                  />
                  <span className={styles.modeLabel}>빠른 컷</span>
                  <span className={styles.modeDesc}>트랜스코딩 없이 즉시 완료</span>
                </label>
                <label className={`${styles.modeOption} ${exportMode === 'precise' ? styles.modeActive : ''}`} data-testid="export-mode-precise">
                  <input
                    type="radio"
                    name="exportMode"
                    checked={exportMode === 'precise'}
                    onChange={() => setExportMode('precise')}
                  />
                  <span className={styles.modeLabel}>정밀 컷</span>
                  <span className={styles.modeDesc}>재인코딩으로 프레임 단위 정확</span>
                </label>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} data-testid="export-cancel-btn" onClick={onClose}>취소</button>
              <button className={styles.confirmBtn} data-testid="export-confirm-btn" onClick={handleExport}>내보내기 시작</button>
            </div>
          </>
        )}

        {phase === 'working' && (
          <>
            <div className={styles.modalTitle}>내보내는 중...</div>
            <div className={styles.modalBody}>
              <div className={styles.exportTrack}>
                <div className={styles.exportFill} style={{ width: `${progress}%` }} />
              </div>
              <div className={styles.exportPct} data-testid="export-pct">{progress}%</div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={async () => {
                const api = (window as any).jamcut
                await api.cancelExport()
              }}>취소</button>
            </div>
          </>
        )}

        {phase === 'done' && (
          <>
            <div className={styles.modalTitle}>완료!</div>
            <div className={styles.modalBody} data-testid="export-done">
              <div style={{ color: 'var(--seg-selected)', fontSize: 32, textAlign: 'center' }}>✓</div>
              <div style={{ textAlign: 'center', color: 'var(--text-2)', marginTop: 8 }}>{exportedCount}개 파일이 저장되었어요</div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.confirmBtn} onClick={onClose}>닫기</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
