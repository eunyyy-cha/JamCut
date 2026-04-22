import { existsSync } from 'fs'
import { join } from 'path'

export default async function globalSetup() {
  const mainEntry = join(__dirname, '../out/main/index.js')
  if (!existsSync(mainEntry)) {
    throw new Error(
      '[E2E] out/main/index.js not found.\n' +
      'Run "npm run build" before running E2E tests.\n' +
      'Or use "npm run test:e2e:build" to build automatically.'
    )
  }
}
