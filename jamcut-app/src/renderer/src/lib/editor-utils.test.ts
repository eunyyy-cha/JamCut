import { describe, it, expect } from 'vitest'
import { isSegmentTooShort, toVideoFileUrl, MIN_SEGMENT_DURATION } from './editor-utils'

// ── T-01: 0초 세그먼트 방어 ─────────────────────────────────────────────

describe('isSegmentTooShort', () => {
  it('rejects zero-length segment (start === end)', () => {
    expect(isSegmentTooShort(10, 10)).toBe(true)
  })

  it('rejects segment shorter than MIN_SEGMENT_DURATION', () => {
    expect(isSegmentTooShort(10, 10.3)).toBe(true)
  })

  it('accepts segment exactly MIN_SEGMENT_DURATION', () => {
    expect(isSegmentTooShort(10, 10 + MIN_SEGMENT_DURATION)).toBe(false)
  })

  it('accepts normal segment', () => {
    expect(isSegmentTooShort(10, 15)).toBe(false)
  })

  it('handles reversed start/end (swap)', () => {
    // 15 → 10 = 5s duration, should be accepted
    expect(isSegmentTooShort(15, 10)).toBe(false)
  })

  it('rejects reversed short segment', () => {
    // 10.2 → 10 = 0.2s, should be rejected
    expect(isSegmentTooShort(10.2, 10)).toBe(true)
  })
})

// ── T-02: video src 경로 Windows 호환 ───────────────────────────────────

describe('toVideoFileUrl', () => {
  it('converts Windows backslash path', () => {
    expect(toVideoFileUrl('C:\\Users\\test\\video.mp4'))
      .toBe('file:///C:/Users/test/video.mp4')
  })

  it('handles Korean characters in path', () => {
    expect(toVideoFileUrl('C:\\Users\\eunyoung\\Videos\\한글 경로\\test.mp4'))
      .toBe('file:///C:/Users/eunyoung/Videos/한글 경로/test.mp4')
  })

  it('handles already forward-slash path', () => {
    expect(toVideoFileUrl('C:/Users/test/video.mp4'))
      .toBe('file:///C:/Users/test/video.mp4')
  })
})
