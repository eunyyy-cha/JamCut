import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { buildOutputPaths, ensureExtension, isSamePath, suggestExportPath } from './export-utils'

describe('ensureExtension', () => {
  it('확장자가 없으면 붙인다', () => {
    expect(ensureExtension('take', '.mp4')).toBe('take.mp4')
  })

  it('같은 확장자는 대소문자와 무관하게 중복으로 붙이지 않는다', () => {
    expect(ensureExtension('take.MP4', '.mp4')).toBe('take.MP4')
  })

  it('이름에 점이 있어도 이름을 자르지 않는다', () => {
    expect(ensureExtension('take.v2', '.mp4')).toBe('take.v2.mp4')
  })
})

describe('buildOutputPaths', () => {
  it('구간이 1개면 고른 이름을 그대로 쓴다', () => {
    expect(buildOutputPaths('기타 솔로.mp4', 1, '.mp4')).toEqual(['기타 솔로.mp4'])
  })

  it('구간이 여러 개면 번호를 붙인다', () => {
    expect(buildOutputPaths('솔로.mp4', 2, '.mp4')).toEqual(['솔로_01.mp4', '솔로_02.mp4'])
  })
})

describe('suggestExportPath', () => {
  const source = 'songs/합주.mov'
  const first = join('songs', '합주_highlight.mp4')

  it('원본과 같은 폴더를 제안한다', () => {
    expect(suggestExportPath(source, 1, '.mp4', () => false)).toBe(first)
  })

  it('이미 있는 이름은 건너뛴다', () => {
    expect(suggestExportPath(source, 1, '.mp4', p => p === first))
      .toBe(join('songs', '합주_highlight (2).mp4'))
  })

  it('여러 구간이면 번호가 붙은 파일과의 충돌도 피한다', () => {
    const numbered = join('songs', '합주_highlight_02.mp4')
    expect(suggestExportPath(source, 2, '.mp4', p => p === numbered))
      .toBe(join('songs', '합주_highlight (2).mp4'))
  })
})

describe('isSamePath', () => {
  it('상대 표기가 달라도 같은 파일이면 true', () => {
    expect(isSamePath('songs/a.mp4', 'songs/x/../a.mp4')).toBe(true)
  })

  it('다른 파일이면 false', () => {
    expect(isSamePath('songs/a.mp4', 'songs/b.mp4')).toBe(false)
  })
})
