import { test, expect } from '../fixtures/electron'
import { mockOpenVideo, mockCreateProject } from '../fixtures/ipc-mocks'
import { EmptyScreenPage } from '../pages/EmptyScreenPage'
import { ProcessingScreenPage } from '../pages/ProcessingScreenPage'

test('waveform 추출 실패 → ProcessingScreen 에러 상태 표시', async ({ page, electronApp }) => {
  await mockOpenVideo(electronApp)
  await mockCreateProject(electronApp)

  // waveform:extract가 error를 반환하도록 mock
  await electronApp.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('waveform:extract')
    ipcMain.handle('waveform:extract', async () => ({ error: 'ffmpeg not found' }))
  })

  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  await emptyScreen.clickDropzone()

  const processingScreen = new ProcessingScreenPage(page)
  await processingScreen.waitForVisible()

  await page.locator('[data-testid="processing-error"]').waitFor({ state: 'visible', timeout: 10_000 })
  expect(await processingScreen.isErrorStateVisible()).toBe(true)
})
