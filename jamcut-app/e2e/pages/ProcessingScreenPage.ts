import type { Page } from '@playwright/test'

export class ProcessingScreenPage {
  constructor(private readonly page: Page) {}

  async waitForVisible(): Promise<void> {
    await this.page.locator('[data-testid="processing-screen"]').waitFor({ state: 'visible' })
  }

  async isVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="processing-screen"]').isVisible()
  }

  /** waveform 완료 후 Editor로 전환될 때까지 대기 */
  async waitForComplete(): Promise<void> {
    await this.page.locator('[data-testid="editor-root"]').waitFor({ state: 'visible', timeout: 15_000 })
  }

  async isSkipButtonVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="skip-btn"]').isVisible()
  }

  async clickSkip(): Promise<void> {
    await this.page.locator('[data-testid="skip-btn"]').click()
  }

  async getProgressPercent(): Promise<number> {
    const text = await this.page.locator('[data-testid="progress-pct"]').textContent()
    return parseInt(text ?? '0', 10)
  }

  async isErrorStateVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="processing-error"]').isVisible()
  }

  async getErrorMessage(): Promise<string> {
    return this.page.locator('[data-testid="processing-error"]').textContent() ?? ''
  }
}
