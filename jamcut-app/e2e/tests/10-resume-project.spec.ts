import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { ElectronApplication } from '@playwright/test'
import { test, expect } from '../fixtures/electron'
import { mockExtractWaveform, mockOpenVideo } from '../fixtures/ipc-mocks'
import { EmptyScreenPage } from '../pages/EmptyScreenPage'

let dir: string
let video: string
let projectJson: string

test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'jamcut-resume-'))
  video = join(dir, '합주.mp4')
  writeFileSync(video, '')
  mkdirSync(join(dir, '합주.bandcut', 'media'), { recursive: true })
  projectJson = join(dir, '합주.bandcut', 'project.json')
})

test.afterEach(() => rmSync(dir, { recursive: true, force: true }))

function save(ids: string[]) {
  writeFileSync(projectJson, JSON.stringify({
    version: 1,
    sourceVideo: video,
    segments: ids.map((id, i) => ({ id, start: i * 10, end: i * 10 + 5, source: 'manual', exportSelected: true }))
  }))
}

/** 실제 project:create를 쓰고, 확인 창만 정해진 버튼을 누른 것으로 대체한다. */
async function setup(app: ElectronApplication, response: number) {
  await mockOpenVideo(app, video)
  await mockExtractWaveform(app)
  await app.evaluate(({ dialog }, r) => {
    const g = globalThis as unknown as { asked: number }
    g.asked = 0
    Object.assign(dialog, { showMessageBox: async () => { g.asked++; return { response: r } } })
  }, response)
}

const asked = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { asked: number }).asked)

test('이어서 열기 → 이전 구간 복원, 새 구간 id가 기존과 겹치지 않는다', async ({ page, electronApp }) => {
  await setup(electronApp, 0)
  save(['a', 'b'])
  await new EmptyScreenPage(page).clickDropzone()
  const items = page.getByTestId('segment-item')
  await expect(items).toHaveCount(2)

  // 새 구간을 만들어 이 세션이 쓰는 id 형식을 알아낸 뒤, 그 id가 저장된 상태로 다시 연다
  const addSegment = async (x: number) => {
    // 편집 화면이 뜬 직후에는 단축키 리스너가 아직 없을 수 있어, 시작점이 찍힐 때까지 누른다
    await expect(async () => {
      await page.keyboard.press('i')
      expect(await page.locator('[class*="inPointMarker"]').count()).toBe(1)
    }).toPass()
    await page.getByTestId('waveform-canvas').click({ position: { x, y: 20 } })
    await page.keyboard.press('o')
  }
  await addSegment(600)
  await expect(items).toHaveCount(3)
  const read = (): string[] =>
    JSON.parse(readFileSync(projectJson, 'utf-8')).segments.map((s: { id: string }) => s.id)
  await expect.poll(() => read().length).toBe(3)
  const used = read().filter(id => id !== 'a' && id !== 'b')

  await page.reload()
  await new EmptyScreenPage(page).clickDropzone()
  await expect(items).toHaveCount(3)
  await addSegment(900) // 앞서 만든 구간(0~600px) 바깥
  await expect(items).toHaveCount(4)
  await expect.poll(() => read().length).toBe(4)
  expect(read()).toContain(used[0])
  expect(new Set(read()).size).toBe(4)
})

test('새로 시작 → 빈 구간으로 열리고, 편집 전에는 저장된 구간이 남아 있다', async ({ page, electronApp }) => {
  await setup(electronApp, 1)
  save(['a', 'b'])
  await new EmptyScreenPage(page).clickDropzone()
  await expect(page.getByTestId('editor-root')).toBeVisible()
  await expect(page.getByTestId('segment-item')).toHaveCount(0)
  expect(JSON.parse(readFileSync(projectJson, 'utf-8')).segments).toHaveLength(2)
})

test('취소 → 현재 화면을 유지한다', async ({ page, electronApp }) => {
  await setup(electronApp, 2)
  save(['a'])
  const empty = new EmptyScreenPage(page)
  await empty.clickDropzone()
  await expect.poll(() => asked(electronApp)).toBe(1)
  await page.waitForTimeout(300)
  await empty.waitForVisible()
  await expect(page.getByTestId('editor-root')).toHaveCount(0)
})

test('저장된 구간이 없으면 묻지 않는다', async ({ page, electronApp }) => {
  await setup(electronApp, 2)
  save([])
  await new EmptyScreenPage(page).clickDropzone()
  await expect(page.getByTestId('editor-root')).toBeVisible()
  expect(await asked(electronApp)).toBe(0)
})
