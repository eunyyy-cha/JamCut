import { basename, dirname, extname, join, resolve } from 'path'

/** 저장 창에서 고른 경로에 확장자를 보장한다. 이미 같은 확장자면 그대로 둔다. */
export function ensureExtension(filePath: string, ext: string): string {
  return extname(filePath).toLowerCase() === ext.toLowerCase() ? filePath : `${filePath}${ext}`
}

/**
 * 사용자가 고른 파일 경로로 실제 출력 경로 목록을 만든다.
 * 1개면 고른 이름 그대로, 여러 개면 `이름_01`, `이름_02` … 로 번호를 붙인다.
 */
export function buildOutputPaths(chosenPath: string, count: number, ext: string): string[] {
  const filePath = ensureExtension(chosenPath, ext)
  if (count <= 1) return [filePath]

  const base = filePath.slice(0, -ext.length)
  return Array.from({ length: count }, (_, i) => `${base}_${String(i + 1).padStart(2, '0')}${ext}`)
}

/**
 * 저장 창의 초기 경로: 원본과 같은 폴더 + 기존 파일과 겹치지 않는 이름.
 * `곡_highlight` 가 이미 있으면 `곡_highlight (2)`, `(3)` … 을 제안한다.
 */
export function suggestExportPath(
  sourceVideo: string,
  count: number,
  ext: string,
  exists: (path: string) => boolean
): string {
  const base = join(dirname(sourceVideo), `${basename(sourceVideo, extname(sourceVideo))}_highlight`)
  let candidate = `${base}${ext}`
  for (let n = 2; [candidate, ...buildOutputPaths(candidate, count, ext)].some(exists); n++) {
    candidate = `${base} (${n})${ext}`
  }
  return candidate
}

/** 두 경로가 같은 파일을 가리키는지 비교한다 (구분자 차이, Windows 대소문자 무시). */
export function isSamePath(a: string, b: string): boolean {
  const [x, y] = [resolve(a), resolve(b)]
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y
}
