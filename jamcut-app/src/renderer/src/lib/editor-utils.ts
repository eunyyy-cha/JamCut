/** Minimum segment duration in seconds */
export const MIN_SEGMENT_DURATION = 0.5

/**
 * Returns true if the segment should be rejected (too short).
 * Handles start > end by swapping.
 */
export function isSegmentTooShort(start: number, end: number): boolean {
  const [a, b] = start <= end ? [start, end] : [end, start]
  return (b - a) < MIN_SEGMENT_DURATION
}

/**
 * Convert a local file path to a file:// URL suitable for <video src>.
 * Handles Windows backslashes and ensures triple-slash prefix.
 */
export function toVideoFileUrl(filePath: string): string {
  return `file:///${filePath.replace(/\\/g, '/')}`
}
