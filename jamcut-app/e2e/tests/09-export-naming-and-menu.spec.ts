import { execFileSync } from 'child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync, readFileSync, statSync } from 'fs'
import { tmpdir } from 'os'
import { join, normalize } from 'path'
import ffmpegPath from 'ffmpeg-static'
import type { ElectronApplication, Page } from '@playwright/test'
import { test, expect } from '../fixtures/electron'
import { MOCK_PROJECT, mockCreateProject, mockExtractWaveform, mockOpenVideo, mockSaveProject } from '../fixtures/ipc-mocks'
import { navigateToEditor, navigateToEditorViaProject } from './helpers'

let dir: string
let source: string

test.beforeEach(() => {
  if (!ffmpegPath) throw new Error('ffmpeg not found')
  dir = mkdtempSync(join(tmpdir(), 'jamcut-e2e-'))
  source = join(dir, '합주.wav')
  execFileSync(ffmpegPath, ['-f', 'lavfi', '-i', 'sine=duration=10', source], { stdio: 'ignore' })
})

test.afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** 저장 창/확인 창을 기록하는 stub으로 교체. 저장 창은 names를 순서대로 돌려준다. */
async function stubDialogs(app: ElectronApplication, paths: string[], response = 0) {
  await app.evaluate(({ dialog }, arg) => {
    const g = globalThis as unknown as { saves: string[]; messages: string[] }
    g.saves = []
    g.messages = []
    const queue = [...arg.paths]
    Object.assign(dialog, {
      showSaveDialog: async (_win: unknown, opts: { defaultPath: string }) => {
        g.saves.push(opts.defaultPath)
        const filePath = queue.shift()
        return filePath ? { canceled: false, filePath } : { canceled: true, filePath: '' }
      },
      showMessageBox: async (_win: unknown, opts: { message: string }) => {
        g.messages.push(opts.message)
        return { response: arg.response }
      }
    })
  }, { paths, response })
}

const calls = (app: ElectronApplication) => app.evaluate(() => {
  const g = globalThis as unknown as { saves: string[]; messages: string[] }
  return { saves: g.saves, messages: g.messages }
})

const segments = [
  { id: 'a', start: 1, end: 3, source: 'manual' as const, exportSelected: true },
  { id: 'b', start: 5, end: 9, source: 'manual' as const, exportSelected: true }
]

async function openEditor(page: Page, app: ElectronApplication) {
  MOCK_PROJECT.sourceVideo = source.replace(/\\/g, '/')
  MOCK_PROJECT.waveformData = { sampleRate: 100, duration: 10, samples: new Array(1000).fill(0.3) }
  await mockSaveProject(app)
  return navigateToEditorViaProject(page, app, segments)
}

test('우클릭 → 내보내기: 그 구간만, 곡 폴더에서 시작해 정한 이름으로 저장', async ({ page, electronApp }) => {
  const editor = await openEditor(page, electronApp)
  const out = join(dir, '기타 솔로.wav')
  await stubDialogs(electronApp, [out])

  await page.getByTestId('segment-block').nth(1).click({ button: 'right' })
  const item = page.getByTestId('segment-export-btn')
  const box = await item.boundingBox()
  const height = await page.evaluate(() => window.innerHeight)
  expect(box && box.y + box.height <= height).toBe(true)
  await item.click()
  await expect(page.getByTestId('export-modal')).toContainText('1개')
  await editor.clickExportStart()
  await editor.waitForExportDone()

  expect((await calls(electronApp)).saves).toEqual([normalize(join(dir, '합주_highlight.wav'))])
  // 4초 구간 (44.1kHz mono 16bit) — 첫 번째 구간(2초)이 아님을 확인
  expect(statSync(out).size / (44100 * 2)).toBeCloseTo(4, 0)
})

test('여러 구간: 번호가 겹치면 확인하고, 다른 이름을 고르면 기존 파일을 보존', async ({ page, electronApp }) => {
  const editor = await openEditor(page, electronApp)
  const existing = join(dir, 'take_02.wav')
  writeFileSync(existing, 'keep')
  await stubDialogs(electronApp, [join(dir, 'take.wav'), join(dir, 'new.wav')])

  await editor.clickExportButton()
  await editor.clickExportStart()
  await editor.waitForExportDone()

  expect((await calls(electronApp)).messages).toHaveLength(1)
  expect(readFileSync(existing, 'utf-8')).toBe('keep')
  expect(existsSync(join(dir, 'new_01.wav')) && existsSync(join(dir, 'new_02.wav'))).toBe(true)
})

test('원본과 같은 이름은 거부하고, 취소하면 모달로 돌아온다', async ({ page, electronApp }) => {
  const editor = await openEditor(page, electronApp)
  const before = readFileSync(source)
  await stubDialogs(electronApp, [source])

  await page.getByTestId('segment-block').first().click({ button: 'right' })
  await page.getByTestId('segment-export-btn').click()
  await editor.clickExportStart()
  await expect(page.getByTestId('export-confirm-btn')).toBeVisible()

  expect((await calls(electronApp)).messages).toHaveLength(1)
  expect(readFileSync(source).equals(before)).toBe(true)
})

const clickNewProject = (app: ElectronApplication) =>
  app.evaluate(({ Menu }) => { Menu.getApplicationMenu()?.getMenuItemById('new-project')?.click() })

test('File → 새 프로젝트 시작: 취소하면 유지, 고르면 새 곡이 열린다', async ({ page, electronApp }) => {
  await navigateToEditor(page, electronApp)
  const filename = page.getByTestId('editor-filename')

  await mockOpenVideo(electronApp, null)
  await clickNewProject(electronApp)
  await page.waitForTimeout(300)
  await expect(filename).toHaveText('test-video.mp4')

  await mockOpenVideo(electronApp, 'C:/mock/new-song.mp4')
  await mockCreateProject(electronApp, 'C:/mock/new-song.bandcut')
  await mockExtractWaveform(electronApp)
  await clickNewProject(electronApp)
  await expect(filename).toHaveText('new-song.mp4')
})

test('자동 분석 중 새 프로젝트로 넘어가면 늦은 분석 결과가 화면을 되돌리지 않는다', async ({ page, electronApp }) => {
  await navigateToEditor(page, electronApp)
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('analysis:detect')
    ipcMain.handle('analysis:detect', () =>
      new Promise(r => setTimeout(() => r({ candidates: [{ start: 0, end: 40 }] }), 1500)))
  })
  await page.getByTestId('analyze-btn').click()
  await mockOpenVideo(electronApp, 'C:/mock/new-song.mp4')
  await clickNewProject(electronApp)

  const filename = page.getByTestId('editor-filename')
  await expect(filename).toHaveText('new-song.mp4')
  await page.waitForTimeout(2000)
  await expect(filename).toHaveText('new-song.mp4')
  await expect(page.getByTestId('segment-item')).toHaveCount(0)
})
