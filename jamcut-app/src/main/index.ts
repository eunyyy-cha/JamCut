import { app, BrowserWindow, ipcMain, dialog, Menu } from 'electron'
import { join, dirname, basename, extname, sep } from 'path'
import { spawn } from 'child_process'
import * as fs from 'fs'
import ffmpegStaticPath from 'ffmpeg-static'
import { buildOutputPaths, isSamePath, suggestExportPath } from './export-utils'
import { findMediaArg, MEDIA_EXTENSIONS } from './launch-file'
import iconPath from '../../resources/icon.png?asset'

// In packaged builds, ffmpeg-static resolves to a path inside app.asar where
// binaries cannot be executed. asarUnpack ships the binary to app.asar.unpacked,
// so the real executable lives at the same path with that substitution.
const ffmpegPath = ffmpegStaticPath
  ? ffmpegStaticPath.replace(`app.asar${sep}`, `app.asar.unpacked${sep}`)
  : null

// ── Window ──────────────────────────────────────────────────────────────
function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    backgroundColor: '#0d1117',
    icon: iconPath,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false  // Allow file:// URLs from localhost origin (needed for local video playback)
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Prevent file drag-and-drop from navigating the window away from the app
  win.webContents.on('will-navigate', (e) => {
    e.preventDefault()
  })

  return win
}

// ── Application Menu ─────────────────────────────────────────────────────
/** 내보내는 중이면 안내 창을 띄우고 true를 돌려준다. */
async function blockedByExport(win: BrowserWindow): Promise<boolean> {
  if (!exportRunning) return false
  await dialog.showMessageBox(win, {
    type: 'info',
    message: '내보내기가 진행 중입니다',
    detail: '내보내기를 마치거나 취소한 뒤 다시 열어 주세요.'
  })
  return true
}

async function requestNewProject(): Promise<void> {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  if (!win || await blockedByExport(win)) return
  win.webContents.send('menu:newProject')
}

function createMenu(): void {
  const isMac = process.platform === 'darwin'
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    {
      label: 'File',
      submenu: [
        { id: 'new-project', label: '새 프로젝트 시작', accelerator: 'CmdOrCtrl+N', click: requestNewProject },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' }
  ]))
}

// ── Open from Explorer ──────────────────────────────────────────────────
// 탐색기 우클릭 "JamCut으로 열기"는 파일 경로를 실행 인자로 넘긴다.
// renderer가 준비되면 file:takePending으로 가져간다.
let pendingFile = findMediaArg(process.argv, fs.existsSync)

ipcMain.handle('file:takePending', () => {
  const file = pendingFile
  pendingFile = null
  return file
})

// 이미 실행 중이면 새 창을 띄우지 않고 기존 창에서 연다
const isPrimaryInstance = app.requestSingleInstanceLock()
if (!isPrimaryInstance) app.quit()

app.on('second-instance', async (_event, argv) => {
  const win = BrowserWindow.getAllWindows()[0]
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.focus()

  const file = findMediaArg(argv, fs.existsSync)
  if (!file || await blockedByExport(win)) return
  pendingFile = file
  win.webContents.send('file:pending')
})

app.whenReady().then(() => {
  if (!isPrimaryInstance) return
  createMenu()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// ── IPC: File Open ───────────────────────────────────────────────────────
ipcMain.handle('dialog:openVideo', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win) return null
  const result = await dialog.showOpenDialog(win, {
    title: '영상·음원 파일 열기',
    filters: [
      { name: '영상·음원 파일', extensions: MEDIA_EXTENSIONS }
    ],
    properties: ['openFile']
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
})

// ── IPC: Waveform Extraction ─────────────────────────────────────────────
// Splits video into N_CHUNKS parallel ffmpeg processes for <3s on 2hr videos.
// Each chunk: -ss <start> -t <dur> -af mono,aresample=100 -f f32le pipe:1
// Extrapolated benchmark: 0.8hr → 1.09s, 2hr → ~2.8s (4 workers)
const WAVEFORM_SAMPLE_RATE = 100
const WAVEFORM_CHUNKS = 4

ipcMain.handle('waveform:extract', async (event, videoPath: string, workspacePath?: string): Promise<{
  sampleRate: number
  duration: number
  samples: number[]
} | { error: string }> => {
  if (!ffmpegPath) return { error: 'ffmpeg-static not found' }
  if (!fs.existsSync(videoPath)) return { error: `File not found: ${videoPath}` }

  const duration = await getVideoDuration(videoPath)
  if (duration <= 0) return { error: 'Could not determine video duration' }

  const start = Date.now()

  // Parallel chunk extraction
  const chunkDur = duration / WAVEFORM_CHUNKS
  const chunkProgress = new Array(WAVEFORM_CHUNKS).fill(0)

  const extractChunk = (chunkIdx: number): Promise<Buffer | { error: string }> => {
    return new Promise((resolve) => {
      const startSec = chunkIdx * chunkDur
      const chunks: Buffer[] = []

      const proc = spawn(ffmpegPath!, [
        '-ss', String(startSec),
        '-i', videoPath,
        '-t', String(chunkDur),
        '-vn',
        '-af', 'aformat=channel_layouts=mono,aresample=' + WAVEFORM_SAMPLE_RATE,
        '-f', 'f32le',
        'pipe:1'
      ], { stdio: ['ignore', 'pipe', 'pipe'] })

      proc.stdout.on('data', (d: Buffer) => chunks.push(d))

      let stderr = ''
      proc.stderr.on('data', (d: Buffer) => {
        stderr += d.toString()
        const m = stderr.match(/time=(\d+):(\d+):(\d+)/)
        if (m) {
          const secs = parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseInt(m[3])
          chunkProgress[chunkIdx] = Math.min(1, secs / chunkDur)
          const overall = Math.round(chunkProgress.reduce((a, b) => a + b, 0) / WAVEFORM_CHUNKS * 100)
          event.sender.send('waveform:progress', overall)
        }
      })

      proc.on('close', (code) => {
        addLog({
          timestamp: new Date().toISOString(),
          command: `ffmpeg -ss ${startSec} -i "${videoPath}" -t ${chunkDur} -vn -af aformat=... -f f32le pipe:1`,
          stderr: stderr.slice(-4000),
          exitCode: code
        })
        if (code !== 0 && code !== null) {
          resolve({ error: `chunk ${chunkIdx} ffmpeg exited ${code}` })
        } else {
          resolve(Buffer.concat(chunks))
        }
      })
      proc.on('error', (err) => resolve({ error: err.message }))
    })
  }

  const results = await Promise.all(
    Array.from({ length: WAVEFORM_CHUNKS }, (_, i) => extractChunk(i))
  )

  for (const r of results) {
    if ('error' in r) return r
  }

  const combined = Buffer.concat(results as Buffer[])
  const floats = new Float32Array(combined.buffer, combined.byteOffset, combined.byteLength / 4)
  const samples = Array.from(floats)

  const elapsed = Date.now() - start
  console.log(`[spike] waveform extracted in ${elapsed}ms (${duration.toFixed(1)}s video, ${samples.length} samples, ${WAVEFORM_CHUNKS} chunks)`)

  event.sender.send('waveform:progress', 100)

  // Cache waveform to workspace if provided
  if (workspacePath) {
    try {
      const wfPath = join(workspacePath, 'media', 'waveform.json')
      fs.writeFileSync(wfPath, JSON.stringify({ sampleRate: WAVEFORM_SAMPLE_RATE, duration, samples }), 'utf-8')
    } catch { /* non-fatal */ }
  }

  return { sampleRate: WAVEFORM_SAMPLE_RATE, duration, samples }
})

// ── Helper: Get video duration ───────────────────────────────────────────
function getVideoDuration(videoPath: string): Promise<number> {
  return new Promise((resolve) => {
    const ffmpeg = spawn(ffmpegPath!, ['-i', videoPath])
    let stderr = ''
    ffmpeg.stderr.on('data', (d: Buffer) => { stderr += d.toString() })
    ffmpeg.on('close', () => {
      const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+)\.(\d+)/)
      if (!m) { resolve(0); return }
      const secs = parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseInt(m[3]) + parseFloat(`0.${m[4]}`)
      resolve(secs)
    })
    ffmpeg.on('error', () => resolve(0))
  })
}

const activeProcesses = new Map<string, ReturnType<typeof spawn>>()

// ── Dev Log Buffer ─────────────────────────────────────────────────────────
interface LogEntry {
  timestamp: string
  command: string
  stderr: string
  exitCode: number | null
}

const LOG_MAX = 100
const devLogs: LogEntry[] = []

function addLog(entry: LogEntry) {
  devLogs.push(entry)
  if (devLogs.length > LOG_MAX) devLogs.shift()
}

// ── IPC: Workspace ────────────────────────────────────────────────────────

interface SavedWork {
  sourceName: string
  segments: ProjectSavePayload['segments']
}

ipcMain.handle('project:create', async (_event, videoPath: string): Promise<{
  workspacePath: string
  saved: SavedWork | null  // 이전에 저장된 구간이 있으면 채워짐
} | { error: string }> => {
  try {
    const dir = dirname(videoPath)
    const name = basename(videoPath, extname(videoPath))
    const workspacePath = join(dir, `${name}.bandcut`)
    const mediaPath = join(workspacePath, 'media')

    fs.mkdirSync(mediaPath, { recursive: true })

    const projectJsonPath = join(workspacePath, 'project.json')
    // Only create project.json if it doesn't already exist
    if (!fs.existsSync(projectJsonPath)) {
      const initial = {
        version: 1,
        sourceVideo: videoPath.replace(/\\/g, '/'),
        proxyVideo: null,
        segments: [],
        createdAt: new Date().toISOString()
      }
      fs.writeFileSync(projectJsonPath, JSON.stringify(initial, null, 2), 'utf-8')
      return { workspacePath, saved: null }
    }

    let saved: SavedWork | null = null
    try {
      const data = JSON.parse(fs.readFileSync(projectJsonPath, 'utf-8'))
      if (Array.isArray(data.segments) && data.segments.length > 0) {
        saved = { sourceName: basename(String(data.sourceVideo ?? videoPath)), segments: data.segments }
      }
    } catch { /* 읽을 수 없는 project.json은 이어서 열 수 없음 */ }

    return { workspacePath, saved }
  } catch (err) {
    return { error: String(err) }
  }
})

ipcMain.handle('dialog:confirmResume', async (event, info: { sourceName: string; segmentCount: number }): Promise<
  'resume' | 'new' | 'cancel'
> => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win) return 'cancel'
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    message: `이전에 작업한 구간이 ${info.segmentCount}개 있습니다. 이어서 열까요?`,
    detail: `저장된 작업: ${info.sourceName}\n\n새로 시작하면 구간을 편집하는 순간 이전 구간이 지워집니다.`,
    buttons: ['이어서 열기', '새로 시작', '취소'],
    defaultId: 0,
    cancelId: 2,
    noLink: true
  })
  return response === 0 ? 'resume' : response === 1 ? 'new' : 'cancel'
})

interface ProjectSavePayload {
  workspacePath: string
  sourceVideo: string
  segments: Array<{ id: string; start: number; end: number; source: string; exportSelected: boolean }>
}

ipcMain.handle('project:save', async (_event, payload: ProjectSavePayload): Promise<{ ok: boolean; error?: string }> => {
  try {
    const projectJsonPath = join(payload.workspacePath, 'project.json')

    if (!fs.existsSync(payload.workspacePath)) {
      return { ok: false, error: 'workspace not found' }
    }

    // Read existing to preserve createdAt
    let createdAt = new Date().toISOString()
    if (fs.existsSync(projectJsonPath)) {
      try {
        const existing = JSON.parse(fs.readFileSync(projectJsonPath, 'utf-8'))
        if (existing.createdAt) createdAt = existing.createdAt
      } catch { /* ignore parse errors */ }
    }

    const data = {
      version: 1,
      sourceVideo: payload.sourceVideo.replace(/\\/g, '/'),
      segments: payload.segments,
      createdAt,
      updatedAt: new Date().toISOString()
    }

    fs.writeFileSync(projectJsonPath, JSON.stringify(data, null, 2), 'utf-8')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('project:load', async (_event, workspacePath: string): Promise<{
  project: {
    version: 1
    sourceVideo: string
    waveformData: { sampleRate: number; duration: number; samples: number[] } | null
    segments: Array<{ id: string; start: number; end: number; source: string; exportSelected: boolean }>
    workspacePath: string
  }
} | { error: string }> => {
  try {
    const projectJsonPath = join(workspacePath, 'project.json')

    if (!fs.existsSync(projectJsonPath)) {
      return { error: 'project.json을 찾을 수 없습니다' }
    }

    const data = JSON.parse(fs.readFileSync(projectJsonPath, 'utf-8'))

    if (!fs.existsSync(data.sourceVideo)) {
      return { error: '원본 영상을 찾을 수 없습니다' }
    }

    // Load waveform if available
    let waveformData: { sampleRate: number; duration: number; samples: number[] } | null = null
    const waveformPath = join(workspacePath, 'media', 'waveform.json')
    if (fs.existsSync(waveformPath)) {
      try {
        waveformData = JSON.parse(fs.readFileSync(waveformPath, 'utf-8'))
      } catch { /* ignore */ }
    }

    return {
      project: {
        version: 1,
        sourceVideo: data.sourceVideo,
        waveformData,
        segments: data.segments ?? [],
        workspacePath
      }
    }
  } catch (err) {
    return { error: String(err) }
  }
})

// ── IPC: Open Project dialog ──────────────────────────────────────────────

ipcMain.handle('dialog:openProject', async () => {
  const result = await dialog.showOpenDialog({
    title: '프로젝트 열기 (.bandcut)',
    properties: ['openDirectory']
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
})

// ── Helper: Run ffmpeg command ────────────────────────────────────────────
function runFfmpeg(args: string[], processKey?: string): Promise<void> {
  const cmdStr = `ffmpeg ${args.join(' ')}`
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath!, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    if (processKey) activeProcesses.set(processKey, proc)

    const stderrChunks: Buffer[] = []
    proc.stderr?.on('data', (chunk: Buffer) => stderrChunks.push(chunk))

    proc.on('close', code => {
      if (processKey) activeProcesses.delete(processKey)
      addLog({
        timestamp: new Date().toISOString(),
        command: cmdStr,
        stderr: Buffer.concat(stderrChunks).toString('utf8').slice(-4000),
        exitCode: code
      })
      code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))
    })
    proc.on('error', err => {
      if (processKey) activeProcesses.delete(processKey)
      addLog({
        timestamp: new Date().toISOString(),
        command: cmdStr,
        stderr: Buffer.concat(stderrChunks).toString('utf8').slice(-4000),
        exitCode: null
      })
      reject(err)
    })
  })
}

// ── IPC: Analysis (silencedetect) ────────────────────────────────────────────
// 파싱 로직은 src/renderer/src/lib/analysis-utils.ts 에 순수 함수로 미러링됨 (unit test용)

function _parseSilenceDetect(stderr: string, duration?: number): Array<{ start: number; end: number }> {
  const silences: Array<{ start: number; end: number }> = []
  let pendingStart: number | null = null
  for (const line of stderr.split('\n')) {
    const startMatch = line.match(/silence_start:\s*([\d.]+)/)
    if (startMatch) { pendingStart = parseFloat(startMatch[1]); continue }
    const endMatch = line.match(/silence_end:\s*([\d.]+)/)
    if (endMatch && pendingStart !== null) {
      silences.push({ start: pendingStart, end: parseFloat(endMatch[1]) })
      pendingStart = null
    }
  }
  if (pendingStart !== null && duration !== undefined) {
    silences.push({ start: pendingStart, end: duration })
  }
  return silences
}

function _silenceToSegments(
  silences: Array<{ start: number; end: number }>,
  duration: number,
  minDuration = 30
): Array<{ start: number; end: number }> {
  if (duration <= 0) return []
  const sorted = [...silences].sort((a, b) => a.start - b.start)
  const candidates: Array<{ start: number; end: number }> = []
  let cursor = 0
  for (const s of sorted) {
    if (s.start > cursor) candidates.push({ start: cursor, end: s.start })
    cursor = s.end
  }
  if (cursor < duration) candidates.push({ start: cursor, end: duration })
  return candidates.filter(c => (c.end - c.start) >= minDuration)
}

ipcMain.handle('analysis:detect', async (event, videoPath: string): Promise<{
  candidates: Array<{ start: number; end: number }>
} | { error: string }> => {
  if (!ffmpegPath) return { error: 'ffmpeg not found' }
  if (!fs.existsSync(videoPath)) return { error: `File not found: ${videoPath}` }

  const duration = await getVideoDuration(videoPath)
  if (duration <= 0) return { error: 'Could not determine video duration' }

  if (!event.sender.isDestroyed()) event.sender.send('analysis:progress', 0)

  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath!, [
      '-i', videoPath,
      '-af', 'silencedetect=noise=-30dB:d=3',
      '-f', 'null',
      '-'
    ], { stdio: ['ignore', 'pipe', 'pipe'] })

    activeProcesses.set('analysis', proc)

    let stderr = ''
    proc.stderr.on('data', (d: Buffer) => {
      stderr += d.toString()
      const m = stderr.match(/time=(\d+):(\d+):(\d+)/)
      if (m && duration > 0 && !event.sender.isDestroyed()) {
        const secs = parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseInt(m[3])
        const pct = Math.min(99, Math.round((secs / duration) * 100))
        event.sender.send('analysis:progress', pct)
      }
    })

    proc.on('close', (code) => {
      activeProcesses.delete('analysis')
      addLog({
        timestamp: new Date().toISOString(),
        command: `ffmpeg -i "${videoPath}" -af silencedetect=noise=-30dB:d=3 -f null -`,
        stderr: stderr.slice(-4000),
        exitCode: code
      })
      if (code !== 0 && code !== null) {
        resolve({ error: `ffmpeg exited ${code}` })
        return
      }
      const silences = _parseSilenceDetect(stderr, duration)
      const candidates = _silenceToSegments(silences, duration)
      if (!event.sender.isDestroyed()) event.sender.send('analysis:progress', 100)
      resolve({ candidates })
    })

    proc.on('error', (err) => {
      activeProcesses.delete('analysis')
      resolve({ error: err.message })
    })
  })
})

// ── IPC: Export ────────────────────────────────────────────────────────────

interface ExportRequest {
  sourceVideo: string
  segments: Array<{ start: number; end: number }>
  mode?: 'fast' | 'precise'  // default: 'fast' (stream copy)
}

let exportCancelled = false
let exportRunning = false

/**
 * 폴더와 파일 이름을 함께 고르는 저장 창을 띄우고 출력 경로 목록을 돌려준다.
 * 원본을 덮어쓰는 이름은 거부하고, 기존 파일과 겹치면 확인을 받는다. 취소하면 null.
 */
async function chooseOutputPaths(
  win: BrowserWindow,
  sourceVideo: string,
  count: number,
  ext: string
): Promise<string[] | null> {
  let defaultPath = suggestExportPath(sourceVideo, count, ext, fs.existsSync)

  while (true) {
    const result = await dialog.showSaveDialog(win, {
      title: count > 1
        ? `저장할 폴더와 이름 선택 (${count}개 파일: 이름_01, 이름_02 …)`
        : '저장할 폴더와 이름 선택',
      defaultPath,
      filters: [{ name: ext.slice(1).toUpperCase(), extensions: [ext.slice(1)] }],
      properties: ['showOverwriteConfirmation']
    })
    if (result.canceled || !result.filePath) return null

    const chosenPath = result.filePath
    const outputPaths = buildOutputPaths(chosenPath, count, ext)
    defaultPath = chosenPath

    if (outputPaths.some(p => isSamePath(p, sourceVideo))) {
      await dialog.showMessageBox(win, {
        type: 'warning',
        message: '원본 파일과 같은 이름으로는 저장할 수 없습니다',
        detail: '다른 이름을 입력해 주세요.'
      })
      continue
    }

    // 고른 이름 그대로인 파일은 저장 창이 이미 덮어쓰기를 확인했다.
    const conflicts = outputPaths.filter(p => p !== chosenPath && fs.existsSync(p))
    if (conflicts.length === 0) return outputPaths

    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      message: `같은 이름의 파일이 ${conflicts.length}개 있습니다. 덮어쓸까요?`,
      detail: conflicts.map(p => basename(p)).join('\n'),
      buttons: ['다른 이름 선택', '덮어쓰기'],
      defaultId: 0,
      cancelId: 0
    })
    if (response === 1) return outputPaths
  }
}

ipcMain.handle('export:run', async (event, req: ExportRequest): Promise<{
  outputPaths: string[]
} | { error: string }> => {
  if (!ffmpegPath) return { error: 'ffmpeg not found' }
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win) return { error: 'window not found' }
  exportCancelled = false

  // 오디오 소스(mp3/wav)는 영상 컨테이너(.mp4)로 담을 수 없으므로 원본 확장자로 내보낸다.
  const srcExt = extname(req.sourceVideo).toLowerCase()
  const isAudio = srcExt === '.mp3' || srcExt === '.wav'
  const outExt = isAudio ? srcExt : '.mp4'

  exportRunning = true
  try {
    // 1. 저장 폴더와 파일 이름 선택
    const outputPaths = await chooseOutputPaths(win, req.sourceVideo, req.segments.length, outExt)
    if (!outputPaths) return { error: 'cancelled' }

    const total = req.segments.length
    const useFastCopy = req.mode !== 'precise'  // default: fast (stream copy)

    // 2. 각 세그먼트를 개별 파일로 직접 trim 출력
    for (let i = 0; i < total; i++) {
      const seg = req.segments[i]
      const outputPath = outputPaths[i]

      if (!event.sender.isDestroyed()) {
        event.sender.send('export:progress', { current: i + 1, total, phase: 'trim' })
      }

      // 정밀 모드 재인코딩 코덱: 오디오는 컨테이너에 맞는 오디오 코덱, 영상은 libx264+aac.
      const preciseArgs = isAudio
        ? srcExt === '.wav'
          ? ['-c:a', 'pcm_s16le']
          : ['-c:a', 'libmp3lame', '-b:a', '192k']
        : ['-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-c:a', 'aac', '-b:a', '192k']

      const trimArgs = useFastCopy
        ? [
            '-ss', String(seg.start),
            '-i', req.sourceVideo,
            '-t', String(seg.end - seg.start),
            '-c', 'copy',
            '-avoid_negative_ts', 'make_zero',
            '-y', outputPath
          ]
        : [
            '-ss', String(seg.start),
            '-i', req.sourceVideo,
            '-t', String(seg.end - seg.start),
            ...preciseArgs,
            '-y', outputPath
          ]

      await runFfmpeg(trimArgs, 'export')
    }

    return { outputPaths }
  } catch (err) {
    // ffmpeg killed by export:cancel → treat as user cancellation
    if (exportCancelled) {
      return { error: 'cancelled' }
    }
    return { error: String(err) }
  } finally {
    exportRunning = false
  }
})

ipcMain.handle('export:cancel', async () => {
  exportCancelled = true
  const proc = activeProcesses.get('export')
  if (proc && !proc.killed) {
    proc.kill('SIGKILL')
    activeProcesses.delete('export')
  }
  return { ok: true }
})

// ── IPC: Dev Logs ──────────────────────────────────────────────────────────
ipcMain.handle('log:get', async () => {
  return { logs: devLogs }
})
