import { useRef, useState } from 'react'
import styles from './EmptyScreen.module.css'

interface Props {
  onOpen: (path?: string) => void
  onOpenProject: () => void
}

export default function EmptyScreen({ onOpen, onOpenProject }: Props) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => setIsDragging(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file && /\.(mp4|mov|avi|mkv)$/i.test(file.name)) {
      const path = (window as any).jamcut.getFilePath(file)
      onOpen(path || undefined)
    }
  }

  return (
    <div className={styles.root} data-testid="empty-screen">
      <div className={styles.logo}>
        <div className={styles.logoMark}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M3 7h8M7 3v8" stroke="white" strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
        </div>
        <span>JamCut</span>
      </div>

      <div
        className={`${styles.dropzone} ${isDragging ? styles.dragging : ''}`}
        data-testid="video-dropzone"
        onClick={() => onOpen()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className={styles.dropzoneIcon}>🎬</div>
        <h2>영상 파일을 여기에 놓으세요</h2>
        <p>mp4, mov 파일을 드래그하거나<br />클릭해서 선택하세요</p>
        <div className={styles.formats}>
          <span className={styles.badge}>.mp4</span>
          <span className={styles.badge}>.mov</span>
          <span className={styles.badge}>최대 2시간</span>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".mp4,.mov,.avi,.mkv"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onOpen()
        }}
      />

      <button className={styles.openProjectBtn} data-testid="open-project-btn" onClick={onOpenProject}>
        이전 프로젝트 열기 (.bandcut)
      </button>

      <p className={styles.hint}>
        합주 영상을 열어 하이라이트 구간을 빠르게 뽑아보세요
      </p>
    </div>
  )
}
