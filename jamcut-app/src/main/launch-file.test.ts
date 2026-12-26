import { describe, it, expect } from 'vitest'
import { findMediaArg } from './launch-file'

const yes = () => true

describe('findMediaArg', () => {
  it('공백·한글 경로와 대문자 확장자를 찾는다', () => {
    expect(findMediaArg(['JamCut.exe', 'D:\\합주 영상\\3월.MP4'], yes)).toBe('D:\\합주 영상\\3월.MP4')
  })

  it('스위치와 앱 진입 파일은 건너뛴다', () => {
    expect(findMediaArg(['electron', '--x=a.mp4', 'main.js', 'a.wav'], yes)).toBe('a.wav')
  })

  it('파일 없이 실행하면 null', () => {
    expect(findMediaArg(['JamCut.exe'], yes)).toBeNull()
    expect(findMediaArg([], yes)).toBeNull()
  })

  it('지원하지 않는 형식이나 없는 파일은 null', () => {
    expect(findMediaArg(['JamCut.exe', 'a.txt'], yes)).toBeNull()
    expect(findMediaArg(['JamCut.exe', 'a.mp4'], () => false)).toBeNull()
  })
})
