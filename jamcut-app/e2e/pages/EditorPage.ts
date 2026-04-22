import type { Page } from '@playwright/test'

export class EditorPage {
  constructor(private readonly page: Page) {}

  async waitForVisible(): Promise<void> {
    await this.page.locator('[data-testid="editor-root"]').waitFor({ state: 'visible' })
  }

  async isVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="editor-root"]').isVisible()
  }

  // ── TopBar ──────────────────────────────────────────────────────────────

  async getFilename(): Promise<string> {
    return this.page.locator('[data-testid="editor-filename"]').textContent() ?? ''
  }

  async clickLogButton(): Promise<void> {
    await this.page.locator('[data-testid="log-btn"]').click()
  }

  async clickExportButton(): Promise<void> {
    await this.page.locator('[data-testid="export-btn"]').click()
  }

  async isExportButtonEnabled(): Promise<boolean> {
    return !(await this.page.locator('[data-testid="export-btn"]').isDisabled())
  }

  // ── 세그먼트 패널 ────────────────────────────────────────────────────────

  async getSegmentCount(): Promise<number> {
    return this.page.locator('[data-testid="segment-item"]').count()
  }

  async clickAutoAnalyze(): Promise<void> {
    await this.page.locator('[data-testid="analyze-btn"]').click()
  }

  async waitForAnalysisComplete(): Promise<void> {
    await this.page.locator('[data-testid="analyze-btn"]:not([disabled])').waitFor({ timeout: 15_000 })
  }

  async isAnalyzingInProgress(): Promise<boolean> {
    return this.page.locator('[data-testid="analyze-btn"]').isDisabled()
  }

  async clickSegment(index: number): Promise<void> {
    await this.page.locator('[data-testid="segment-item"]').nth(index).click()
  }

  async toggleSegmentExport(index: number): Promise<void> {
    await this.page.locator('[data-testid="segment-item"]').nth(index)
      .locator('input[type="checkbox"]').click()
  }

  async deleteSegment(index: number): Promise<void> {
    await this.page.locator('[data-testid="segment-item"]').nth(index)
      .locator('[data-testid="segment-delete-btn"]').click()
  }

  // ── 재생 컨트롤 ──────────────────────────────────────────────────────────

  async clickPlayPause(): Promise<void> {
    await this.page.locator('[data-testid="play-pause-btn"]').click()
  }

  async getCurrentTimeText(): Promise<string> {
    return this.page.locator('[data-testid="time-display"]').textContent() ?? ''
  }

  // ── Waveform Canvas ───────────────────────────────────────────────────────

  async isWaveformCanvasVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="waveform-canvas"]').isVisible()
  }

  async clickWaveformAt(percentX: number): Promise<void> {
    const canvas = this.page.locator('[data-testid="waveform-canvas"]')
    const box = await canvas.boundingBox()
    if (!box) throw new Error('waveform canvas not found')
    await canvas.click({ position: { x: box.width * percentX, y: box.height / 2 } })
  }

  // ── Export Modal ──────────────────────────────────────────────────────────

  async isExportModalVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="export-modal"]').isVisible()
  }

  async selectExportMode(mode: 'fast' | 'precise'): Promise<void> {
    await this.page.locator(`[data-testid="export-mode-${mode}"]`).click()
  }

  async clickExportStart(): Promise<void> {
    await this.page.locator('[data-testid="export-confirm-btn"]').click()
  }

  async clickExportCancel(): Promise<void> {
    await this.page.locator('[data-testid="export-cancel-btn"]').click()
  }

  async waitForExportDone(): Promise<void> {
    await this.page.locator('[data-testid="export-done"]').waitFor({ state: 'visible', timeout: 20_000 })
  }

  async getExportProgressPercent(): Promise<number> {
    const text = await this.page.locator('[data-testid="export-pct"]').textContent()
    return parseInt(text ?? '0', 10)
  }

  // ── Log Modal ─────────────────────────────────────────────────────────────

  async isLogModalVisible(): Promise<boolean> {
    return this.page.locator('[data-testid="log-modal"]').isVisible()
  }

  async waitForLogModal(): Promise<void> {
    await this.page.locator('[data-testid="log-modal"]').waitFor({ state: 'visible' })
  }

  async closeLogModal(): Promise<void> {
    await this.page.locator('[data-testid="log-modal-close"]').click()
  }
}
