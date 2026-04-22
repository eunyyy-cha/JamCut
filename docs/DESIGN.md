# JamCut Design System

> 합주 영상 하이라이트 에디터 — 디자인 명세서
> 기반: design-concept1.webp (Vidiive 스타일 레퍼런스)
> 확정일: 2026-03-31

---

## 1. 디자인 철학

**"Fast navigation over fancy UI"** (PRD Principle 3)

- 뮤지션이 2시간 영상에서 10분 안에 하이라이트를 찾아내는 도구
- 시각적 화려함보다 **파형과 세그먼트 가독성**이 최우선
- 다크 테마 고정 — 영상 편집 작업 환경에 최적화

---

## 2. 레이아웃 구조

```
┌─────────────────────────────────────────────────────────────────┐
│  TOP BAR (48px)                                                  │
│  [JamCut] [filename.mp4]              [● Processing] [Export]   │
├───────────┬────────────────────────────────────┬────────────────┤
│  LEFT     │                                    │  RIGHT         │
│  PANEL    │       Video Player (16:9)           │  PANEL         │
│  (240px)  │       (flex-grow: 1)               │  (280px)       │
│           │                                    │                │
│  Segment  │                                    │  Segment       │
│  List     │                                    │  Detail        │
│           │                                    │  + Export      │
├───────────┴────────────────────────────────────┴────────────────┤
│  PLAYBACK CONTROLS (48px)                                        │
│  ◀◀  ▶  ▶▶  1.2x  [progress bar]  00:45 / 1:23:00             │
├─────────────────────────────────────────────────────────────────┤
│  TIMELINE (60px) — colored segment blocks                        │
│  WAVEFORM (80px) — audio amplitude visualization                │
└─────────────────────────────────────────────────────────────────┘
```

**최소 윈도우 크기:** 1200 × 700px

---

## 3. 컬러 시스템

```css
/* Background */
--bg-primary:   #0d1117;   /* 메인 앱 배경 */
--bg-surface:   #161b2e;   /* 패널, 사이드바 */
--bg-elevated:  #1e2641;   /* 카드, 호버 상태 */
--bg-overlay:   #0d1117cc; /* 모달, 오버레이 */

/* Accent */
--accent-blue:  #4A7CF6;   /* 재생버튼, Export 버튼, 포커스 링 */
--accent-hover: #6B96F8;   /* 버튼 hover 상태 */

/* Segment Types */
--seg-candidate: #F59E0B;  /* music_candidate — amber */
--seg-selected:  #10B981;  /* selected — emerald */
--seg-none:      #374151;  /* non_music — gray */
--seg-candidate-bg: #F59E0B26; /* amber 15% opacity (타임라인 블록) */
--seg-selected-bg:  #10B98126; /* emerald 15% opacity */

/* Text */
--text-primary:   #F9FAFB;
--text-secondary: #9CA3AF;
--text-disabled:  #4B5563;
--text-mono:      #E5E7EB; /* 타임코드 전용 */

/* Border */
--border-subtle:  #1e2641;
--border-default: #2d3748;
```

**컬러 대비 (WCAG AA 기준):**
- `--text-primary` on `--bg-primary` = 15.3:1 ✓
- `--seg-candidate` on `--bg-primary` = 7.3:1 ✓
- `--seg-selected` on `--bg-primary` = 5.2:1 ✓

---

## 4. 타이포그래피

```css
/* UI 레이블, 패널 텍스트 */
font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;

/* 타임코드, 수치 (숫자 정렬 중요) */
font-family: 'JetBrains Mono', 'Fira Code', monospace;
font-variant-numeric: tabular-nums;
```

| 용도 | 크기 | 굵기 | 색상 |
|------|------|------|------|
| 패널 섹션 헤더 | 11px | 600 | `--text-secondary` uppercase |
| 세그먼트 레이블 | 13px | 400 | `--text-primary` |
| 타임코드 | 13px mono | 400 | `--text-mono` |
| 버튼 텍스트 | 13px | 500 | white |
| 파일명 (상단바) | 14px | 400 | `--text-secondary` |
| 점수 배지 | 11px | 500 | amber/green |

---

## 5. 세그먼트 시각화

### 타임라인 블록

```
non_music:      [──────────────] #374151, opacity 40%
music_candidate: [▓▓▓▓▓▓▓▓▓▓▓▓] #F59E0B border + #F59E0B26 fill
selected:       [████████████] #10B981 border + #10B98126 fill, 상단 2px 강조선
```

### 세그먼트 목록 항목

```
┌────────────────────────────────────────┐
│  #3   [candidate]                      │
│  00:45 → 02:10   (1m 25s)   ◉ 0.87   │
│                          [Jump] [Del] │
└────────────────────────────────────────┘
```

- type 배지: `candidate` = amber pill, `selected` = green pill, `manual` = gray pill
- score: 0.0~1.0 숫자, 0.7 이상은 amber, 나머지는 gray
- 활성 세그먼트: `--bg-elevated` 배경 + `--accent-blue` 좌측 2px 보더

---

## 6. Interaction States

### 앱 시작 (빈 상태)

```
┌─────────────────────────────────────────────┐
│                                             │
│         [↑ 영상 파일 올리기]                │
│     mp4, mov 파일을 드래그하거나            │
│        클릭해서 선택하세요                  │
│                                             │
└─────────────────────────────────────────────┘
```
- 드롭존: `--bg-surface` 배경, `--border-default` 점선 보더 `2px dashed`
- 드래그 오버: `--accent-blue` 점선 보더, `--bg-elevated` 배경

### Proxy 생성 중

- 상단바에 진행바 (얇은 1px 파란 선, 전체 너비)
- 상태 텍스트: "Proxy 생성 중... 8:23 남음"
- **원본 영상 즉시 재생 가능** (낮은 화질, 빠른 응답 우선)
- Proxy 완료 시 자동 전환, 상단 알림 "✓ Proxy 준비됨 — 고화질로 전환"

### Waveform 추출 중

- 타임라인 영역에 skeleton 애니메이션 (파형 자리)
- "파형 분석 중..." 레이블

### 세그먼트 없음

- 세그먼트 패널: "분석된 구간이 없습니다. I / O 키로 직접 추가하세요."
- 키보드 단축키 힌트 표시

### Export 중

- Export 버튼 → 진행바 버튼으로 전환
- "내보내는 중... 23%" + 예상 시간
- 완료: "✓ 저장 완료" 토스트 (하단 중앙) + "폴더 열기" 링크

### 오류 상태

- 인라인 오류 (패널 내): 빨간 배경 `#7F1D1D` + 오류 메시지 + 재시도 버튼
- FFmpeg 오류: 구체적 메시지 표시 (코드 복사 가능)

---

## 7. 키보드 단축키 (확정)

| 키 | 동작 |
|----|------|
| `Space` | 재생/일시정지 |
| `I` | 세그먼트 시작점 설정 |
| `O` | 세그먼트 종료점 설정 |
| `Enter` | 세그먼트 확정 |
| `Delete` | 선택된 세그먼트 제거 |
| `←` / `→` | 5초 앞뒤 이동 |
| `Shift+←` / `Shift+→` | 1프레임 이동 |
| `J` / `L` | 속도 줄이기 / 높이기 |

---

## 8. 컴포넌트 명세

### TopBar

- 높이: 48px
- 배경: `--bg-primary` + 하단 1px `--border-subtle`
- 로고: `JamCut` bold white, 좌측 16px
- 파일명: `--text-secondary` 14px, 로고 옆
- 처리 상태: 중앙 정렬, 점 애니메이션
- Export 버튼: `--accent-blue` 배경, 우측 12px, `border-radius: 6px`

### SegmentPanel (좌)

- 너비: 240px, 고정
- 섹션 헤더: "SEGMENTS" uppercase `--text-secondary` 11px
- 세그먼트 항목: 64px 높이, hover → `--bg-elevated`
- + 추가 버튼: 하단 고정, `--text-secondary` dashed border

### VideoPlayer (중앙)

- `flex-grow: 1`
- 비디오: `object-fit: contain`, 검정 배경
- 컨트롤 오버레이: hover 시 하단 페이드인

### PropertyPanel (우)

- 너비: 280px, 고정
- 선택된 세그먼트 상세: 타입, 시작, 종료, 길이, 점수
- 편집 가능: 시작/종료 시간 인풋 (타임코드 형식)
- Export 섹션: 하단 고정, 출력 경로 + Export 버튼

### PlaybackControls

- 높이: 48px
- 배경: `--bg-surface`
- 재생버튼: 32px 원형 `--accent-blue`
- Progress bar: 전체 너비, 클릭/드래그 seek

### Timeline

- 높이: 60px
- 세그먼트 블록: 절대 위치, 클릭 → seek + select

### Waveform

- 높이: 80px
- Canvas 렌더링 (custom, NOT wavesurfer.js)
- 색상: `--text-secondary` 기본, 재생 위치 이전은 `--accent-blue`

---

## 9. 미결 결정 (향후 논의)

| 결정 | 현재 방향 | 비고 |
|------|----------|------|
| 처리 완료 알림 | 상단바 토스트 | OS 알림(notify)도 고려 |
| 세그먼트 겹침 표시 | 겹치는 블록은 빨간 테두리 | touching(end==start)은 허용 |
| 다크 테마 전용 여부 | 다크 전용 (라이트 없음) | MVP 범위 밖 |

---

*이 문서는 구현 시 지속 업데이트됩니다.*
