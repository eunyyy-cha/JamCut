import type { ElectronApplication, Page } from '@playwright/test'
import {
  mockFullOpenFlow,
  mockOpenProjectFlow,
  mockDetectSegments,
  mockSaveProject,
  MOCK_PROJECT,
} from '../fixtures/ipc-mocks'
import { EmptyScreenPage } from '../pages/EmptyScreenPage'
import { ProcessingScreenPage } from '../pages/ProcessingScreenPage'
import { EditorPage } from '../pages/EditorPage'
import type { Segment } from '../../src/renderer/src/types'

/** EmptyScreen → ProcessingScreen → Editor 전체 흐름 */
export async function navigateToEditor(
  page: Page,
  electronApp: ElectronApplication
): Promise<EditorPage> {
  await mockFullOpenFlow(electronApp)

  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  await emptyScreen.clickDropzone()

  const processingScreen = new ProcessingScreenPage(page)
  await processingScreen.waitForComplete()

  const editor = new EditorPage(page)
  await editor.waitForVisible()
  return editor
}

/** 세그먼트가 선택된 상태의 Editor로 진입 */
export async function navigateToEditorWithSegments(
  page: Page,
  electronApp: ElectronApplication,
  candidates = [{ start: 10, end: 60 }, { start: 80, end: 110 }]
): Promise<EditorPage> {
  await mockDetectSegments(electronApp, candidates)
  const editor = await navigateToEditor(page, electronApp)

  await editor.clickAutoAnalyze()
  await editor.waitForAnalysisComplete()

  // 첫 번째 세그먼트 체크박스 활성화 (export 활성화용)
  await editor.toggleSegmentExport(0)

  return editor
}

/** 이전 프로젝트 열기 흐름 */
export async function navigateToEditorViaProject(
  page: Page,
  electronApp: ElectronApplication,
  segments: Segment[] = []
): Promise<EditorPage> {
  const project = { ...MOCK_PROJECT, segments }
  await mockOpenProjectFlow(electronApp, project)

  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  await emptyScreen.clickOpenProject()

  const editor = new EditorPage(page)
  await editor.waitForVisible()
  return editor
}
