import { contextBridge, ipcRenderer, webUtils } from 'electron'

// Expose safe API to renderer
contextBridge.exposeInMainWorld('jamcut', {
  // File dialog
  openVideo: () => ipcRenderer.invoke('dialog:openVideo'),
  openProject: () => ipcRenderer.invoke('dialog:openProject'),

  // Application menu (File → 새 프로젝트 시작)
  onNewProject: (cb: () => void) => {
    const handler = () => cb()
    ipcRenderer.on('menu:newProject', handler)
    return () => ipcRenderer.removeListener('menu:newProject', handler)
  },

  // 탐색기에서 "JamCut으로 열기"로 넘어온 파일
  takePendingFile: () => ipcRenderer.invoke('file:takePending'),
  onPendingFile: (cb: () => void) => {
    const handler = () => cb()
    ipcRenderer.on('file:pending', handler)
    return () => ipcRenderer.removeListener('file:pending', handler)
  },

  // Waveform extraction
  extractWaveform: (videoPath: string, workspacePath?: string) =>
    ipcRenderer.invoke('waveform:extract', videoPath, workspacePath),
  onWaveformProgress: (cb: (pct: number) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, pct: number) => cb(pct)
    ipcRenderer.on('waveform:progress', handler)
    return () => ipcRenderer.removeListener('waveform:progress', handler)
  },

  // Project persistence
  createProject: (videoPath: string) =>
    ipcRenderer.invoke('project:create', videoPath),
  confirmResume: (info: { sourceName: string; segmentCount: number }) =>
    ipcRenderer.invoke('dialog:confirmResume', info),
  saveProject: (payload: {
    workspacePath: string
    sourceVideo: string
    segments: Array<{ id: string; start: number; end: number; source: string; exportSelected: boolean }>
  }) => ipcRenderer.invoke('project:save', payload),
  loadProject: (workspacePath: string) =>
    ipcRenderer.invoke('project:load', workspacePath),

  // File path (webUtils.getPathForFile replaces file.path removed in Electron 32)
  getFilePath: (file: File) => webUtils.getPathForFile(file),

  // Export
  exportHighlight: (req: { sourceVideo: string; segments: Array<{ start: number; end: number }>; mode?: 'fast' | 'precise' }) =>
    ipcRenderer.invoke('export:run', req),
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
  onExportProgress: (cb: (p: { current: number; total: number; phase: string }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, p: { current: number; total: number; phase: string }) => cb(p)
    ipcRenderer.on('export:progress', handler)
    return () => ipcRenderer.removeListener('export:progress', handler)
  },

  // Dev logs
  getLogs: () => ipcRenderer.invoke('log:get'),

  // Auto analysis (silencedetect)
  detectSegments: (videoPath: string) =>
    ipcRenderer.invoke('analysis:detect', videoPath),
  onAnalysisProgress: (cb: (pct: number) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, pct: number) => cb(pct)
    ipcRenderer.on('analysis:progress', handler)
    return () => ipcRenderer.removeListener('analysis:progress', handler)
  }
})

// Type declaration — consumed by renderer
export type JamCutAPI = {
  openVideo: () => Promise<string | null>
  openProject: () => Promise<string | null>
  onNewProject: (cb: () => void) => () => void
  takePendingFile: () => Promise<string | null>
  onPendingFile: (cb: () => void) => () => void
  extractWaveform: (videoPath: string, workspacePath?: string) => Promise<
    { sampleRate: number; duration: number; samples: number[] } |
    { error: string }
  >
  onWaveformProgress: (cb: (pct: number) => void) => () => void
  createProject: (videoPath: string) => Promise<{
    workspacePath: string
    saved: {
      sourceName: string
      segments: Array<{ id: string; start: number; end: number; source: string; exportSelected: boolean }>
    } | null
  } | { error: string }>
  confirmResume: (info: { sourceName: string; segmentCount: number }) => Promise<'resume' | 'new' | 'cancel'>
  saveProject: (payload: {
    workspacePath: string
    sourceVideo: string
    segments: Array<{ id: string; start: number; end: number; source: string; exportSelected: boolean }>
  }) => Promise<{ ok: boolean; error?: string }>
  loadProject: (workspacePath: string) => Promise<{
    project: {
      version: 1
      sourceVideo: string
      waveformData: { sampleRate: number; duration: number; samples: number[] } | null
      segments: Array<{ id: string; start: number; end: number; source: string; exportSelected: boolean }>
      workspacePath: string
    }
  } | { error: string }>
  getFilePath: (file: File) => string
  exportHighlight: (req: { sourceVideo: string; segments: Array<{ start: number; end: number }>; mode?: 'fast' | 'precise' }) =>
    Promise<{ outputPaths: string[] } | { error: string }>
  cancelExport: () => Promise<{ ok: boolean }>
  onExportProgress: (cb: (p: { current: number; total: number; phase: string }) => void) => () => void
  getLogs: () => Promise<{ logs: Array<{ timestamp: string; command: string; stderr: string; exitCode: number | null }> }>
  detectSegments: (videoPath: string) =>
    Promise<{ candidates: Array<{ start: number; end: number }> } | { error: string }>
  onAnalysisProgress: (cb: (pct: number) => void) => () => void
}
