import { test, expect } from '../fixtures/electron'
import { mockDetectSegments } from '../fixtures/ipc-mocks'
import { navigateToEditor } from './helpers'

test('자동 분석 실행 → 세그먼트 목록에 후보가 추가된다', async ({ page, electronApp }) => {
  await mockDetectSegments(electronApp, [
    { start: 10, end: 60 },
    { start: 80, end: 110 },
  ])
  const editor = await navigateToEditor(page, electronApp)

  expect(await editor.getSegmentCount()).toBe(0)
  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  expect(await editor.getSegmentCount()).toBe(2)
})

test('자동 분석 후보는 체크박스 비활성 → 내보내기 버튼 비활성 유지', async ({ page, electronApp }) => {
  await mockDetectSegments(electronApp)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  expect(await editor.isExportButtonEnabled()).toBe(false)
})

test('세그먼트 체크박스 활성화 → 내보내기 버튼 활성화', async ({ page, electronApp }) => {
  await mockDetectSegments(electronApp)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  await editor.toggleSegmentExport(0)
  expect(await editor.isExportButtonEnabled()).toBe(true)
})

test('세그먼트 삭제 → 목록에서 제거됨', async ({ page, electronApp }) => {
  await mockDetectSegments(electronApp)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  const beforeCount = await editor.getSegmentCount()
  await editor.deleteSegment(0)
  expect(await editor.getSegmentCount()).toBe(beforeCount - 1)
})
