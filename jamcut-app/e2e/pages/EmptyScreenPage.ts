import type { Page } from '@playwright/test'

export class EmptyScreenPage {
  constructor(private readonly page: Page) {}

  async waitForVisible(): Promise<void> {
    await this.page.locator('[data-testid="empty-screen"]').waitFor({ state: 'visible' })
  }

  async isVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="empty-screen"]').isVisible()
  }

  async isDropzoneVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="video-dropzone"]').isVisible()
  }

  async isOpenProjectButtonVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="open-project-btn"]').isVisible()
  }

  async clickDropzone(): Promise<void> {
    await this.page.locator('[data-testid="video-dropzone"]').click()
  }

  async clickOpenProject(): Promise<void> {
    await this.page.locator('[data-testid="open-project-btn"]').click()
  }
}
