export interface Segment {
  id: string
  start: number        // seconds
  end: number          // seconds
  source: 'manual' | 'auto'
  exportSelected: boolean
}

export interface WaveformData {
  sampleRate: number   // 100
  duration: number     // total seconds
  samples: number[]    // float[], length = ceil(duration * sampleRate)
}

export interface Project {
  version: 1
  sourceVideo: string
  waveformData: WaveformData | null
  segments: Segment[]
  workspacePath: string | null
}

export type ProcessingStatus =
  | { stage: 'idle' }
  | { stage: 'waveform'; pct: number }
  | { stage: 'ready' }
  | { stage: 'error'; message: string }
