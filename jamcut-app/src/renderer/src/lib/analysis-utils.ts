/** 자동 분석 후보 구간의 최소 길이 (초) */
export const AUTO_SEGMENT_MIN_DURATION = 30

export interface SilenceInterval {
  start: number
  end: number
}

/**
 * ffmpeg silencedetect stderr 출력을 침묵 구간 배열로 파싱한다.
 * 영상 끝까지 침묵인 경우(silence_start만 있고 silence_end 없음)는
 * duration 인자를 전달해야 처리된다.
 */
export function parseSilenceDetect(stderr: string, duration?: number): SilenceInterval[] {
  const silences: SilenceInterval[] = []
  let pendingStart: number | null = null

  for (const line of stderr.split('\n')) {
    const startMatch = line.match(/silence_start:\s*([\d.]+)/)
    if (startMatch) {
      pendingStart = parseFloat(startMatch[1])
      continue
    }
    const endMatch = line.match(/silence_end:\s*([\d.]+)/)
    if (endMatch && pendingStart !== null) {
      silences.push({ start: pendingStart, end: parseFloat(endMatch[1]) })
      pendingStart = null
    }
  }

  // 영상 끝까지 침묵 (trailing silence)
  if (pendingStart !== null && duration !== undefined) {
    silences.push({ start: pendingStart, end: duration })
  }

  return silences
}

/**
 * 침묵 구간 배열을 받아 비침묵(후보) 구간 배열을 반환한다.
 * minDuration(기본 30초) 미만 구간은 제외한다.
 */
export function silenceToSegments(
  silences: SilenceInterval[],
  duration: number,
  minDuration: number = AUTO_SEGMENT_MIN_DURATION
): Array<{ start: number; end: number }> {
  if (duration <= 0) return []

  const sorted = [...silences].sort((a, b) => a.start - b.start)
  const candidates: Array<{ start: number; end: number }> = []
  let cursor = 0

  for (const s of sorted) {
    if (s.start > cursor) {
      candidates.push({ start: cursor, end: s.start })
    }
    cursor = s.end
  }

  if (cursor < duration) {
    candidates.push({ start: cursor, end: duration })
  }

  return candidates.filter(c => (c.end - c.start) >= minDuration)
}
