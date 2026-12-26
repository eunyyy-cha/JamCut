import { test as base, _electron as electron } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

interface ElectronFixtures {
  electronApp: ElectronApplication
  page: Page
}

export const test = base.extend<ElectronFixtures>({
  electronApp: async ({}, use) => {
    // 앱은 단일 실행만 허용하므로, 사용 중인 JamCut이나 다른 테스트와 겹치지 않게 분리한다
    const userData = mkdtempSync(join(tmpdir(), 'jamcut-userdata-'))
    const app = await electron.launch({
      args: [join(__dirname, '../../out/main/index.js'), `--user-data-dir=${userData}`],
      env: {
        ...process.env,
        NODE_ENV: 'test',
        ELECTRON_NO_ATTACH_CONSOLE: '1',
      },
    })
    await use(app)
    await app.close()
    rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  },

  page: async ({ electronApp }, use) => {
    const page = await electronApp.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await use(page)
  },
})

export { expect } from '@playwright/test'
export type { ElectronApplication, Page }
