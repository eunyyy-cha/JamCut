import type { ElectronApplication } from '@playwright/test'

type Segment = { id: string; start: number; end: number; source: 'manual' | 'auto'; exportSelected: boolean }
type WaveformData = { sampleRate: number; duration: number; samples: number[] }

// ── Mock 기본값 ───────────────────────────────────────────────────────────────

export const MOCK_VIDEO_PATH = 'C:/mock/test-video.mp4'
export const MOCK_WORKSPACE_PATH = 'C:/mock/test-video.bandcut'

export const MOCK_WAVEFORM: WaveformData = {
  sampleRate: 100,
  duration: 120,
  samples: Array.from({ length: 12000 }, (_, i) => Math.sin(i * 0.1) * 0.5),
}

export const MOCK_CANDIDATES = [
  { start: 10, end: 60 },
  { start: 80, end: 110 },
]

export const MOCK_PROJECT = {
  version: 1 as const,
  sourceVideo: MOCK_VIDEO_PATH,
  waveformData: MOCK_WAVEFORM,
  segments: [] as Segment[],
  workspacePath: MOCK_WORKSPACE_PATH,
}

// ── 핸들러 교체 헬퍼 (내부용) ────────────────────────────────────────────────

async function replaceHandler(
  app: ElectronApplication,
  channel: string,
  returnValue: unknown
): Promise<void> {
  await app.evaluate(
    ({ ipcMain }, { ch, val }) => {
      ipcMain.removeHandler(ch)
      ipcMain.handle(ch, async () => val)
    },
    { ch: channel, val: returnValue }
  )
}

// ── 공개 Mock 함수 ────────────────────────────────────────────────────────────

export async function mockOpenVideo(
  app: ElectronApplication,
  videoPath: string | null = MOCK_VIDEO_PATH
): Promise<void> {
  await replaceHandler(app, 'dialog:openVideo', videoPath)
}

export async function mockOpenProject(
  app: ElectronApplication,
  workspacePath: string | null = MOCK_WORKSPACE_PATH
): Promise<void> {
  await replaceHandler(app, 'dialog:openProject', workspacePath)
}

export async function mockCreateProject(
  app: ElectronApplication,
  workspacePath = MOCK_WORKSPACE_PATH
): Promise<void> {
  await replaceHandler(app, 'project:create', { workspacePath })
}

export async function mockSaveProject(app: ElectronApplication): Promise<void> {
  await replaceHandler(app, 'project:save', { ok: true })
}

export async function mockGetLogs(app: ElectronApplication): Promise<void> {
  await replaceHandler(app, 'log:get', { logs: [] })
}

export async function mockExtractWaveform(
  app: ElectronApplication,
  data: WaveformData = MOCK_WAVEFORM
): Promise<void> {
  await app.evaluate(
    ({ ipcMain }, payload) => {
      ipcMain.removeHandler('waveform:extract')
      ipcMain.handle('waveform:extract', async (event) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send('waveform:progress', 100)
        }
        return payload
      })
    },
    data
  )
}

export async function mockDetectSegments(
  app: ElectronApplication,
  candidates: { start: number; end: number }[] = MOCK_CANDIDATES
): Promise<void> {
  await app.evaluate(
    ({ ipcMain }, val) => {
      ipcMain.removeHandler('analysis:detect')
      ipcMain.handle('analysis:detect', async (event) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send('analysis:progress', 100)
        }
        return { candidates: val }
      })
    },
    candidates
  )
}

export async function mockExportHighlight(
  app: ElectronApplication,
  outputPaths: string[] = ['C:/mock/output/test-video_highlight_01.mp4']
): Promise<void> {
  await app.evaluate(
    ({ ipcMain }, val) => {
      ipcMain.removeHandler('export:run')
      ipcMain.handle('export:run', async (event) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send('export:progress', { current: 1, total: 1, phase: 'trim' })
        }
        return { outputPaths: val }
      })
    },
    outputPaths
  )
}

export async function mockLoadProject(
  app: ElectronApplication,
  project = MOCK_PROJECT
): Promise<void> {
  await replaceHandler(app, 'project:load', { project })
}

// ── 복합 Mock (편의용) ────────────────────────────────────────────────────────

/** waveform 추출이 절대 완료되지 않는 mock — ProcessingScreen이 계속 표시됨 (skip 테스트용) */
export async function mockExtractWaveformPending(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('waveform:extract')
    ipcMain.handle('waveform:extract', async () => new Promise(() => {}))
  })
}

/** EmptyScreen → ProcessingScreen → Editor 전환에 필요한 전체 mock */
export async function mockFullOpenFlow(app: ElectronApplication): Promise<void> {
  await mockOpenVideo(app)
  await mockCreateProject(app)
  await mockSaveProject(app)
  await mockExtractWaveform(app)
  await mockGetLogs(app)
}

/** 이전 프로젝트 열기 흐름에 필요한 전체 mock */
export async function mockOpenProjectFlow(
  app: ElectronApplication,
  project = MOCK_PROJECT
): Promise<void> {
  await mockOpenProject(app)
  await mockLoadProject(app, project)
  await mockGetLogs(app)
}
