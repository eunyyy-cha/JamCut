import { test, expect } from '../fixtures/electron'
import { mockGetLogs } from '../fixtures/ipc-mocks'
import { navigateToEditor } from './helpers'
import { EditorPage } from '../pages/EditorPage'

test('Editor에 waveform canvas가 렌더링된다', async ({ page, electronApp }) => {
  const editor = await navigateToEditor(page, electronApp)
  expect(await editor.isWaveformCanvasVisible()).toBe(true)
})

test('세그먼트 없으면 내보내기 버튼이 비활성화된다', async ({ page, electronApp }) => {
  const editor = await navigateToEditor(page, electronApp)
  expect(await editor.isExportButtonEnabled()).toBe(false)
})

test('log 버튼 클릭 시 log modal이 열린다', async ({ page, electronApp }) => {
  await mockGetLogs(electronApp)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickLogButton()
  await editor.waitForLogModal()  // async onClick 완료 대기
  expect(await editor.isLogModalVisible()).toBe(true)
})

test('log modal 닫기 버튼 클릭 시 모달이 닫힌다', async ({ page, electronApp }) => {
  await mockGetLogs(electronApp)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickLogButton()
  await editor.waitForLogModal()
  await editor.closeLogModal()
  expect(await editor.isLogModalVisible()).toBe(false)
})

test('파일명이 Editor 상단에 표시된다', async ({ page, electronApp }) => {
  const editor = await navigateToEditor(page, electronApp)
  const filename = await editor.getFilename()
  expect(filename).toBe('test-video.mp4')
})
