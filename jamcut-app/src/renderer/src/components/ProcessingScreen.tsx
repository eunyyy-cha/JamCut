import type { ProcessingStatus } from '../types'
import styles from './ProcessingScreen.module.css'

interface Props {
  status: ProcessingStatus
  onSkip: () => void
}

export default function ProcessingScreen({ status, onSkip }: Props) {
  const pct = status.stage === 'waveform' ? status.pct : 0

  if (status.stage === 'error') {
    return (
      <div className={styles.root} data-testid="processing-screen">
        <div className={styles.errorIcon}>⚠️</div>
        <div className={styles.title}>처리 중 오류 발생</div>
        <div className={styles.subtitle} style={{ color: 'var(--red)' }} data-testid="processing-error">
          {status.message}
        </div>
        <button className={styles.skipBtn} data-testid="skip-btn" onClick={onSkip}>
          그래도 계속하기
        </button>
      </div>
    )
  }

  const stageLabel =
    status.stage === 'waveform' ? '파형 추출 중' :
    status.stage === 'ready' ? '완료' : '준비 중'

  return (
    <div className={styles.root} data-testid="processing-screen">
      <div className={styles.icon}>🎵</div>
      <div className={styles.title}>영상을 분석하고 있어요</div>
      <div className={styles.subtitle}>
        파형 데이터를 추출하는 중이에요. 잠시만 기다려주세요.
      </div>

      <div className={styles.steps}>
        <Step
          icon="✓"
          state="done"
          label="파일 읽기"
          sub="영상 메타데이터 확인 완료"
        />
        <Step
          icon={status.stage === 'waveform' ? '⟳' : '✓'}
          state={status.stage === 'waveform' ? 'active' : 'done'}
          label="파형 추출"
          sub={status.stage === 'waveform' ? `${pct}% 완료` : '완료'}
        />
      </div>

      <div className={styles.progressWrap}>
        <div className={styles.track}>
          <div className={styles.fill} data-testid="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className={styles.pct} data-testid="progress-pct">{pct}%</span>
      </div>

      <div className={styles.stageLabel}>{stageLabel}</div>
      <button className={styles.skipBtn} data-testid="skip-btn" onClick={onSkip}>
        지금 바로 편집 시작하기 →
      </button>
    </div>
  )
}

function Step({ icon, state, label, sub }: {
  icon: string
  state: 'done' | 'active' | 'wait'
  label: string
  sub: string
}) {
  return (
    <div className={styles.step}>
      <div className={`${styles.stepIcon} ${styles[state]}`}>{icon}</div>
      <div>
        <div className={styles.stepLabel}>{label}</div>
        <div className={styles.stepSub}>{sub}</div>
      </div>
    </div>
  )
}
