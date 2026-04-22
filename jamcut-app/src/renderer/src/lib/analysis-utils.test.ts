import { describe, it, expect } from 'vitest'
import { parseSilenceDetect, silenceToSegments, AUTO_SEGMENT_MIN_DURATION } from './analysis-utils'

// ── parseSilenceDetect ────────────────────────────────────────────────────────

describe('parseSilenceDetect', () => {
  it('침묵 구간 하나를 파싱한다', () => {
    const stderr = [
      '[silencedetect @ 0x7f] silence_start: 10.5',
      '[silencedetect @ 0x7f] silence_end: 30.2 | silence_duration: 19.7'
    ].join('\n')
    expect(parseSilenceDetect(stderr)).toEqual([{ start: 10.5, end: 30.2 }])
  })

  it('여러 침묵 구간을 파싱한다', () => {
    const stderr = [
      '[silencedetect @ 0x] silence_start: 0',
      '[silencedetect @ 0x] silence_end: 5.0 | silence_duration: 5.0',
      '[silencedetect @ 0x] silence_start: 100.0',
      '[silencedetect @ 0x] silence_end: 150.5 | silence_duration: 50.5'
    ].join('\n')
    expect(parseSilenceDetect(stderr)).toEqual([
      { start: 0, end: 5 },
      { start: 100, end: 150.5 }
    ])
  })

  it('마지막 silence_start에 end 없으면 duration으로 닫는다', () => {
    const stderr = '[silencedetect @ 0x] silence_start: 120.0'
    expect(parseSilenceDetect(stderr, 180)).toEqual([{ start: 120, end: 180 }])
  })

  it('duration 없으면 trailing silence 무시한다', () => {
    const stderr = '[silencedetect @ 0x] silence_start: 120.0'
    expect(parseSilenceDetect(stderr)).toEqual([])
  })

  it('빈 stderr → 빈 배열', () => {
    expect(parseSilenceDetect('')).toEqual([])
  })

  it('silencedetect 관련 없는 stderr는 무시한다', () => {
    const stderr = [
      'ffmpeg version 6.0',
      'Input #0, mov,mp4,m4a,3gp,3g2,mj2, from "test.mp4"',
      '  Duration: 00:02:00.00, start: 0.000000'
    ].join('\n')
    expect(parseSilenceDetect(stderr, 120)).toEqual([])
  })
})

// ── silenceToSegments ─────────────────────────────────────────────────────────

describe('silenceToSegments', () => {
  it(`${AUTO_SEGMENT_MIN_DURATION}초 이상 구간만 반환한다`, () => {
    // 침묵: 0→5, 50→60 → 후보: 5→50 (45s ✓), 60→100 (40s ✓)
    const silences = [{ start: 0, end: 5 }, { start: 50, end: 60 }]
    expect(silenceToSegments(silences, 100)).toEqual([
      { start: 5, end: 50 },
      { start: 60, end: 100 }
    ])
  })

  it(`${AUTO_SEGMENT_MIN_DURATION}초 미만 구간은 필터링한다`, () => {
    // 침묵: 0→60, 80→100 → 후보: 60→80 (20s, 필터)
    const silences = [{ start: 0, end: 60 }, { start: 80, end: 100 }]
    expect(silenceToSegments(silences, 100)).toEqual([])
  })

  it('침묵 없으면 전체 영상이 1개 후보', () => {
    expect(silenceToSegments([], 120)).toEqual([{ start: 0, end: 120 }])
  })

  it('전체 침묵이면 빈 배열', () => {
    expect(silenceToSegments([{ start: 0, end: 120 }], 120)).toEqual([])
  })

  it('duration <= 0 → 빈 배열', () => {
    expect(silenceToSegments([], 0)).toEqual([])
    expect(silenceToSegments([], -1)).toEqual([])
  })

  it('minDuration 커스텀 값으로 오버라이드 가능', () => {
    // 침묵: 0→5 → 후보: 5→20 (15s). minDuration=10이면 통과
    const silences = [{ start: 0, end: 5 }]
    expect(silenceToSegments(silences, 20, 10)).toEqual([{ start: 5, end: 20 }])
    // minDuration=20이면 필터
    expect(silenceToSegments(silences, 20, 20)).toEqual([])
  })

  it('영상 시작부터 침묵이면 첫 후보 0초부터 시작 안 함', () => {
    // 침묵: 0→40 → 후보: 40→120 (80s)
    const silences = [{ start: 0, end: 40 }]
    expect(silenceToSegments(silences, 120)).toEqual([{ start: 40, end: 120 }])
  })

  it('영상 끝까지 침묵이면 마지막 후보 없음', () => {
    // 침묵: 100→120 → 후보: 0→100 (100s ✓), 120→120 없음
    const silences = [{ start: 100, end: 120 }]
    expect(silenceToSegments(silences, 120)).toEqual([{ start: 0, end: 100 }])
  })

  it('침묵 순서 무관 — 정렬 후 처리', () => {
    const silences = [{ start: 50, end: 60 }, { start: 0, end: 5 }]
    expect(silenceToSegments(silences, 100)).toEqual([
      { start: 5, end: 50 },
      { start: 60, end: 100 }
    ])
  })
})
