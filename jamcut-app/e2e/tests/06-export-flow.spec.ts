import { test, expect } from '../fixtures/electron'
import { mockExportHighlight } from '../fixtures/ipc-mocks'
import { navigateToEditorWithSegments } from './helpers'

test('Export 모달 → 취소 클릭 → 모달이 닫힌다', async ({ page, electronApp }) => {
  const editor = await navigateToEditorWithSegments(page, electronApp)

  await editor.clickExportButton()
  expect(await editor.isExportModalVisible()).toBe(true)

  await editor.clickExportCancel()
  expect(await editor.isExportModalVisible()).toBe(false)
})

test('Export 모달 → 내보내기 시작 → 완료 상태', async ({ page, electronApp }) => {
  await mockExportHighlight(electronApp)
  const editor = await navigateToEditorWithSegments(page, electronApp)

  await editor.clickExportButton()
  expect(await editor.isExportModalVisible()).toBe(true)

  await editor.clickExportStart()
  await editor.waitForExportDone()
})

test('Export 정밀 컷 모드 선택 가능', async ({ page, electronApp }) => {
  const editor = await navigateToEditorWithSegments(page, electronApp)

  await editor.clickExportButton()
  await editor.selectExportMode('precise')

  const radio = page.locator('[data-testid="export-mode-precise"] input[type="radio"]')
  expect(await radio.isChecked()).toBe(true)
})
