import { test, expect } from '../fixtures/electron'
import { mockFullOpenFlow, mockOpenVideo, mockCreateProject, mockExtractWaveformPending } from '../fixtures/ipc-mocks'
import { EmptyScreenPage } from '../pages/EmptyScreenPage'
import { ProcessingScreenPage } from '../pages/ProcessingScreenPage'
import { EditorPage } from '../pages/EditorPage'

test('영상 선택 → Editor 전환 (waveform 포함)', async ({ page, electronApp }) => {
  // waveform mock이 즉시 완료되므로 ProcessingScreen을 거쳐 바로 Editor로 전환됨
  await mockFullOpenFlow(electronApp)

  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  await emptyScreen.clickDropzone()

  // ProcessingScreen이 너무 빨리 지나가므로 Editor 도착만 확인
  const editor = new EditorPage(page)
  await editor.waitForVisible()
  expect(await editor.isVisible()).toBe(true)
  expect(await editor.isWaveformCanvasVisible()).toBe(true)
})

test('ProcessingScreen에서 스킵 → Editor 전환 (waveform 없음)', async ({ page, electronApp }) => {
  // waveform 추출이 절대 완료되지 않는 mock → ProcessingScreen이 계속 표시됨
  await mockOpenVideo(electronApp)
  await mockCreateProject(electronApp)
  await mockExtractWaveformPending(electronApp)

  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  await emptyScreen.clickDropzone()

  // 이제 ProcessingScreen이 계속 표시됨
  const processingScreen = new ProcessingScreenPage(page)
  await processingScreen.waitForVisible()
  expect(await processingScreen.isSkipButtonVisible()).toBe(true)

  await processingScreen.clickSkip()

  const editor = new EditorPage(page)
  await editor.waitForVisible()
  expect(await editor.isVisible()).toBe(true)
})
