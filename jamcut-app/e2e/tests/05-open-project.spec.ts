import { test, expect } from '../fixtures/electron'
import { mockOpenProject } from '../fixtures/ipc-mocks'
import { navigateToEditorViaProject } from './helpers'
import { EmptyScreenPage } from '../pages/EmptyScreenPage'

test('이전 프로젝트 열기 → Editor 직접 전환', async ({ page, electronApp }) => {
  const editor = await navigateToEditorViaProject(page, electronApp, [
    { id: 'seg-1', start: 10, end: 60, source: 'manual', exportSelected: true }
  ])
  expect(await editor.isVisible()).toBe(true)
  expect(await editor.getSegmentCount()).toBe(1)
  expect(await editor.isExportButtonEnabled()).toBe(true)
})

test('openProject 취소 (null 반환) → EmptyScreen 유지', async ({ page, electronApp }) => {
  await mockOpenProject(electronApp, null)

  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  await emptyScreen.clickOpenProject()

  // 취소 시 아무 일도 없어야 함
  await page.waitForTimeout(500)
  expect(await emptyScreen.isVisible()).toBe(true)
})
