import { useState, useCallback, useEffect, useRef } from 'react'
import type { Project, ProcessingStatus, Segment, WaveformData } from './types'
import EmptyScreen from './components/EmptyScreen'
import ProcessingScreen from './components/ProcessingScreen'
import Editor from './components/Editor'

type AppState =
  | { view: 'empty' }
  | { view: 'processing'; status: ProcessingStatus; videoPath: string; segments: Segment[] }
  | { view: 'editor'; project: Project }

export default function App() {
  const [state, setState] = useState<AppState>({ view: 'empty' })

  // 가장 최근에 연 영상만 화면에 반영한다 (추출 도중 다른 영상을 열면 이전 결과는 버림)
  const openRequestRef = useRef(0)

  const handleOpenVideo = useCallback(async (videoPath: string) => {
    const api = (window as any).jamcut

    // Step 1: Create workspace (.bandcut/ directory)
    let workspacePath: string | null = null
    const createResult = await api.createProject(videoPath)
    if (!('error' in createResult)) {
      workspacePath = createResult.workspacePath
    }

    // 이전에 작업한 구간이 있으면 이어서 열지 묻는다. 취소하면 현재 화면을 유지한다.
    let segments: Segment[] = []
    const saved = createResult.saved
    if (saved) {
      const choice = await api.confirmResume({
        sourceName: saved.sourceName,
        segmentCount: saved.segments.length
      })
      if (choice === 'cancel') return
      if (choice === 'resume') segments = saved.segments
    }

    const requestId = ++openRequestRef.current
    setState({ view: 'processing', videoPath, segments, status: { stage: 'waveform', pct: 0 } })

    // Step 2: Extract waveform
    const removeProgress = api.onWaveformProgress((pct: number) => {
      if (requestId !== openRequestRef.current) return
      setState(prev =>
        prev.view === 'processing'
          ? { ...prev, status: { stage: 'waveform', pct } }
          : prev
      )
    })

    const startMs = Date.now()
    const result = await api.extractWaveform(videoPath, workspacePath ?? undefined)
    removeProgress()
    if (requestId !== openRequestRef.current) return

    if ('error' in result) {
      setState({
        view: 'processing',
        videoPath,
        segments,
        status: { stage: 'error', message: result.error }
      })
      return
    }

    const waveformMs = Date.now() - startMs
    console.log(`[spike] waveform extracted in ${waveformMs}ms for ${result.duration.toFixed(1)}s video`)

    const waveform: WaveformData = result
    const project: Project = {
      version: 1,
      sourceVideo: videoPath,
      waveformData: waveform,
      segments,
      workspacePath
    }

    setState({ view: 'editor', project })
  }, [])

  const handlePickFile = useCallback(async (droppedPath?: string) => {
    if (droppedPath) {
      handleOpenVideo(droppedPath)
      return
    }
    const api = (window as any).jamcut
    const path = await api.openVideo()
    if (path) handleOpenVideo(path)
  }, [handleOpenVideo])

  // 메뉴 File → 새 프로젝트 시작: 파일 선택을 취소하면 현재 화면을 유지한다
  useEffect(() => {
    const api = (window as any).jamcut
    return api.onNewProject(() => { handlePickFile() })
  }, [handlePickFile])

  const handleOpenProject = useCallback(async () => {
    const api = (window as any).jamcut
    const workspacePath = await api.openProject()
    if (!workspacePath) return

    const result = await api.loadProject(workspacePath)
    if ('error' in result) {
      alert(`프로젝트를 열 수 없습니다: ${result.error}`)
      return
    }

    const p = result.project
    const project: Project = {
      version: 1,
      sourceVideo: p.sourceVideo,
      waveformData: p.waveformData,
      segments: p.segments,
      workspacePath: p.workspacePath
    }
    setState({ view: 'editor', project })
  }, [])

  if (state.view === 'empty') {
    return <EmptyScreen onOpen={handlePickFile} onOpenProject={handleOpenProject} />
  }

  if (state.view === 'processing') {
    return (
      <ProcessingScreen
        status={state.status}
        onSkip={() => {
          // Open editor with no waveform yet
          setState({
            view: 'editor',
            project: {
              version: 1,
              sourceVideo: state.videoPath,
              waveformData: null,
              segments: state.segments,
              workspacePath: null
            }
          })
        }}
      />
    )
  }

  return (
    <Editor
      project={state.project}
      onProjectChange={(project) => setState({ view: 'editor', project })}
    />
  )
}
