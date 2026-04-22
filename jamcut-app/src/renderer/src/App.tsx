import { useState, useCallback } from 'react'
import type { Project, ProcessingStatus, WaveformData } from './types'
import EmptyScreen from './components/EmptyScreen'
import ProcessingScreen from './components/ProcessingScreen'
import Editor from './components/Editor'

type AppState =
  | { view: 'empty' }
  | { view: 'processing'; status: ProcessingStatus; videoPath: string }
  | { view: 'editor'; project: Project }

export default function App() {
  const [state, setState] = useState<AppState>({ view: 'empty' })

  const handleOpenVideo = useCallback(async (videoPath: string) => {
    setState({ view: 'processing', videoPath, status: { stage: 'waveform', pct: 0 } })

    const api = (window as any).jamcut

    // Step 1: Create workspace (.bandcut/ directory)
    let workspacePath: string | null = null
    const createResult = await api.createProject(videoPath)
    if (!('error' in createResult)) {
      workspacePath = createResult.workspacePath
    }

    // Step 2: Extract waveform
    const removeProgress = api.onWaveformProgress((pct: number) => {
      setState(prev =>
        prev.view === 'processing'
          ? { ...prev, status: { stage: 'waveform', pct } }
          : prev
      )
    })

    const startMs = Date.now()
    const result = await api.extractWaveform(videoPath, workspacePath ?? undefined)
    removeProgress()

    if ('error' in result) {
      setState({
        view: 'processing',
        videoPath,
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
      segments: [],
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
              segments: [],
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
