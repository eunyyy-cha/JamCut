import { extname } from 'path'

/** 열 수 있는 영상·음원 확장자 (점 제외). build/installer.nsh의 등록 목록과 맞춘다. */
export const MEDIA_EXTENSIONS = ['mp4', 'mov', 'avi', 'mkv', 'mp3', 'wav']

/** 실행 인자에서 열어야 할 영상·음원 파일 경로를 찾는다. 없으면 null. */
export function findMediaArg(argv: string[], exists: (path: string) => boolean): string | null {
  return argv.slice(1).find(arg =>
    !arg.startsWith('--') &&
    MEDIA_EXTENSIONS.includes(extname(arg).slice(1).toLowerCase()) &&
    exists(arg)
  ) ?? null
}
