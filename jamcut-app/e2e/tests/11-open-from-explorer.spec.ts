import { execFileSync, spawn } from 'child_process'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import electronPath from 'electron'
import ffmpegPath from 'ffmpeg-static'
import { _electron, test, expect } from '@playwright/test'

const main = join(__dirname, '../../out/main/index.js')

test('파일 경로로 실행하면 바로 열리고, 실행 중에 또 열면 같은 창에서 바뀐다', async () => {
  if (!ffmpegPath) throw new Error('ffmpeg not found')
  const dir = mkdtempSync(join(tmpdir(), 'jamcut-open-'))
  const userData = `--user-data-dir=${join(dir, 'user-data')}`
  const first = join(dir, '3월 합주.wav')
  const second = join(dir, '4월 합주.wav')
  for (const f of [first, second]) {
    execFileSync(ffmpegPath, ['-f', 'lavfi', '-i', 'sine=duration=5', f], { stdio: 'ignore' })
  }

  const app = await _electron.launch({ args: [main, userData, first] })
  try {
    const page = await app.firstWindow()
    const filename = page.getByTestId('editor-filename')
    await expect(filename).toHaveText('3월 합주.wav')

    // 두 번째 실행은 파일을 넘기고 스스로 종료해야 한다
    const exitCode = await new Promise<number | null>((resolve, reject) => {
      const child = spawn(String(electronPath), [main, userData, second], { stdio: 'ignore' })
      child.on('exit', resolve)
      child.on('error', reject)
    })
    expect(exitCode).toBe(0)
    await expect(filename).toHaveText('4월 합주.wav')
    expect(app.windows()).toHaveLength(1)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
})
