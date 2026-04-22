import { test, expect } from '../fixtures/electron'
import { mockDetectSegments } from '../fixtures/ipc-mocks'
import { navigateToEditor } from './helpers'

test('자동 분석 완료 후 analyze 버튼이 재활성화된다', async ({ page, electronApp }) => {
  await mockDetectSegments(electronApp)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  expect(await editor.isAnalyzingInProgress()).toBe(false)
})

test('자동 분석 후 세그먼트가 1개 이상 추가된다', async ({ page, electronApp }) => {
  await mockDetectSegments(electronApp, [{ start: 5, end: 50 }])
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  expect(await editor.getSegmentCount()).toBeGreaterThan(0)
})
