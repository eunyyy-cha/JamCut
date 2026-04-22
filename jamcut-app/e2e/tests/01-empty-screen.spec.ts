import { test, expect } from '../fixtures/electron'
import { EmptyScreenPage } from '../pages/EmptyScreenPage'

test('앱 시작 시 EmptyScreen이 표시된다', async ({ page }) => {
  const emptyScreen = new EmptyScreenPage(page)
  await emptyScreen.waitForVisible()
  expect(await emptyScreen.isDropzoneVisible()).toBe(true)
  expect(await emptyScreen.isOpenProjectButtonVisible()).toBe(true)
})
