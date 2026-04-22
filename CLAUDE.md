# CLAUDE.md

이 파일은 Claude Code(claude.ai/code)가 이 저장소의 코드를 다룰 때 참고하는 가이드입니다.
**이 문서에 명시된 원칙과 제약사항은 모든 코드 생성·수정의 최우선 기준입니다.**


## 엔지니어링 스킬

`skills/` 디렉토리에 AI 에이전트용 엔지니어링 워크플로우 스킬이 있습니다.
태스크 시작 시 `skills/using-skills/SKILL.md`를 참조하여 적용할 스킬을 결정합니다.

---

## Read Order

작업을 시작하기 전에 아래 순서로 문서를 읽습니다.

1. **이 파일 (`CLAUDE.md`)** — 원칙, 제약사항, 코드 컨벤션
2. **`docs/pipeline.md`** — 작업 루프 (계획 → 구현 → 검증 → 완료)
3. **`docs/tracker.md`** — 현재 작업 상태, 다음 할 일, 수락 기준
4. **`docs/DESIGN.md`** — UI/디자인 명세 (UI 관련 작업일 때)
5. **`docs/PRD.md`** — 제품 요구사항 (새 기능 작업일 때)

> tracker.md에 없는 작업은 시작하지 않습니다. 새 작업이 필요하면 사용자에게 먼저 확인합니다.

---

## 프로젝트 개요

JamCut은 긴 합주 녹화(1~2시간)에서 하이라이트 구간을 찾아주는 로컬 전용 데스크톱 앱입니다. Electron + React + FFmpeg으로 제작됩니다. 모든 처리는 로컬에서 수행되며 클라우드 업로드는 없습니다.

앱 코드는 전부 `jamcut-app/`에 있습니다. 루트 디렉토리에는 설계 문서(`docs/DESIGN.md`, `docs/PRD.md`)가 있습니다.

---

## 변하지 않는 원칙

아래 원칙은 프로젝트의 정체성입니다. 어떤 작업에서도 이 원칙을 위반하는 코드를 생성하지 않습니다.

### 1. 로컬 전용 — 네트워크 호출 없음

모든 처리는 사용자의 로컬 머신에서 수행됩니다. 앱 코드에 `fetch`, `axios`, `http`, WebSocket 등 네트워크 호출을 추가하지 않습니다. 사용자의 합주 영상은 절대로 외부로 나가지 않습니다.

> **왜?** 합주 영상은 개인적이고 용량이 크며, 사용자는 편집 결과를 선택적으로만 공유하기를 원합니다.

### 2. 자동은 어시스트, 결정은 사용자

자동 분석(음악 후보 감지 등)은 후보를 제안할 뿐, 최종 선택·삭제·내보내기는 반드시 사용자의 명시적 행동이 필요합니다. 자동으로 세그먼트를 삭제하거나, 사용자 확인 없이 내보내기를 시작하는 코드를 작성하지 않습니다.

> **왜?** "이 부분이 좋다"는 판단은 기계보다 연주자가 낫습니다. 도구는 탐색 속도를 높이되, 편집 판단을 대신하지 않습니다.

### 3. 커스텀 Canvas waveform — 외부 라이브러리 사용 금지

waveform 렌더링은 `useWaveform.ts`의 커스텀 Canvas 코드를 사용합니다. wavesurfer.js 등 외부 오디오 시각화 라이브러리를 도입하지 않습니다.

> **왜?** 2시간 영상의 파형을 3초 안에 렌더링해야 합니다. 범용 라이브러리는 이 규모에서 성능 목표를 달성하지 못합니다. (벤치마크 목표: 2시간 → 3초 미만, 현재 ~2.8초)

### 4. 프로세스 격리 — Renderer에서 Node API 직접 접근 금지

`contextIsolation: true`, `nodeIntegration: false`. Renderer(React)는 `window.jamcut.*`을 통해서만 메인 프로세스와 통신합니다. `require('fs')`, `require('child_process')` 등을 renderer 코드에서 직접 import하지 않습니다.

> **왜?** Electron 보안 모범 사례입니다. 모든 파일 시스템·ffmpeg 작업은 메인 프로세스에서 IPC를 통해 처리합니다.

---

## 현재 방식 (변경 가능 — 논의 후 수정)

아래 항목들은 현재 채택된 방식이지만, 더 나은 대안이 있으면 논의 후 변경할 수 있습니다.
**단, Claude Code가 임의로 변경하지 않습니다. 변경이 필요하다고 판단되면 먼저 이유와 대안을 제시하고, 사용자 승인 후 작업합니다.**

### 상태 관리: prop drilling (전역 상태 관리자 없음)

현재 `App.tsx`와 `Editor.tsx`가 모든 상태를 소유하고, props로 전달합니다. 전역 상태 라이브러리(zustand, jotai, Redux 등)는 사용하지 않습니다.

> **현재 이유:** 앱 초기 단계에서 상태가 단순했기 때문.
> **진화 방향:** 과거 프로젝트 불러오기 등 기능이 늘어나면 복잡도가 증가할 예정. 그 시점에 상태 관리 도입을 논의.

### IPC 응답 형태: `{ ok: boolean; error?: string }`

모든 IPC 핸들러는 성공 시 `{ ok: true, ...payload }`, 실패 시 `{ ok: false, error: string }`을 반환합니다.

> **현재 이유:** renderer에서 일관된 에러 처리를 위해 채택.
> **열린 부분:** 더 나은 패턴(예: Result 타입, discriminated union)이 있으면 논의 가능.

### 세그먼트 조작: 순수 함수 (`editor-utils.ts`)

세그먼트 추가/삭제/분할 등의 로직은 `editor-utils.ts`의 순수 함수로 분리되어 있습니다. 입력을 받아 새로운 배열을 반환하며, 상태를 직접 변이하지 않습니다.

> **현재 이유:** 테스트 용이성. 입력/출력만으로 검증 가능.
> **열린 부분:** 세그먼트 로직이 복잡해지면 구조 변경 논의 가능.

---

## 디렉토리 구조

```
JamCut/
├── README.md
├── CLAUDE.md                        ← Claude Code 가이드 (이 파일)
├── docs/
│   ├── DESIGN.md                    ← 설계 문서
│   ├── PRD.md                       ← 제품 요구사항
│   ├── pipeline.md                  ← 작업 루프 (계획→구현→검증→완료)
│   └── tracker.md                   ← 현재 작업 상태 추적
└── jamcut-app/                      ← 앱 코드 전체
    ├── package.json
    ├── electron.vite.config.ts
    ├── tsconfig.json
    └── src/
        ├── main/
        │   └── index.ts             ← Electron 메인 프로세스 (IPC 핸들러, ffmpeg spawn)
        ├── preload/
        │   └── index.ts             ← contextBridge — window.jamcut.* 노출
        └── renderer/
            ├── index.html
            └── src/
                ├── main.tsx
                ├── App.tsx          ← 최상위 뷰 상태 머신 (empty → processing → editor)
                ├── components/
                │   ├── Editor.tsx           ← 편집 화면 (타임라인, 세그먼트)
                │   ├── EmptyScreen.tsx      ← 파일 선택 화면
                │   └── ProcessingScreen.tsx ← waveform 추출 진행 화면
                ├── hooks/
                │   └── useWaveform.ts       ← Canvas waveform 렌더링
                ├── lib/
                │   ├── editor-utils.ts      ← 세그먼트 조작 순수 함수
                │   ├── editor-utils.test.ts
                │   ├── analysis-utils.ts    ← 자동 분석 결과 처리
                │   └── analysis-utils.test.ts
                ├── styles/
                │   └── global.css
                └── types/
                    └── index.ts             ← 공유 타입 (Segment, WaveformData 등)
```

## 명령어

모든 명령어는 `jamcut-app/`에서 실행합니다:

```bash
npm run dev        # Electron + Vite 개발 서버 시작 (핫 리로드)
npm run build      # 프로덕션 빌드 → out/
npm run test       # Vitest 전체 실행
npm run test -- --run src/renderer/src/lib/editor-utils.test.ts  # 단일 테스트 파일
npm run lint       # Biome 검사 (아직 미설치 — 예정)
npm run lint:fix   # Biome 자동 수정 (아직 미설치 — 예정)
```

---

## 아키텍처

### 프로세스 경계

```
Renderer (React)       Preload (contextBridge)      Main (Node.js)
─────────────────      ──────────────────────       ──────────────────────────
window.jamcut.* ──────► ipcRenderer.invoke() ──────► ipcMain.handle()
                        ipcRenderer.on()              ipcMain.emit()  ← 진행 이벤트
                                                      │
                                                      ├── ffmpeg spawn (waveform)
                                                      ├── ffmpeg spawn (export)
                                                      └── ffmpeg spawn (analysis)
```

### IPC 채널 네이밍

`namespace:action` 형식 — 예: `waveform:extract`, `dialog:openVideo`, `export:run`, `export:cancel`, `log:get`.

IPC 핸들러는 성공 시 `{ ok: true }`, 실패 시 `{ ok: false; error: string }`를 반환합니다. 진행 이벤트는 `event.sender.send('channel:progress', pct)`로 단방향 푸시됩니다.

### 앱 상태 흐름

`App.tsx`가 최상위 뷰 상태 머신을 소유합니다:

```
'empty'  ──(파일 선택)──►  'processing'  ──(waveform 완료)──►  'editor'
    │                           │
    │ (프로젝트 열기)             └──(건너뛰기)──► 'editor' (waveform 없음)
    ▼
  project:load ──► 'editor' (세그먼트 + waveform 복원)
```

`Project` 객체는 `Editor`로 전달되고, `onProjectChange`를 통해 불변으로 업데이트됩니다.

### 워크스페이스 모델

열린 비디오마다 소스 파일 옆에 `.bandcut/` 디렉토리가 생성됩니다:

```
합주_20260320.bandcut/
├── project.json        ← segments[], sourceVideo (상대 경로)
└── media/
    └── waveform.json   ← { sampleRate, duration, samples[] }
```

`Project.workspacePath`는 `.bandcut/`의 절대 경로를 가집니다. `null`이면 세션이 임시(저장 없음)입니다. 자동 저장은 세그먼트 변경 후 1초 딜레이 디바운스로 `Editor.tsx` → `project:save` IPC를 통해 발생합니다.

### Waveform 파이프라인

1. `waveform:extract` IPC → 메인이 비디오를 4개 청크로 나눠 병렬 ffmpeg 실행 (`-f f32le` raw float32 출력)
2. 청크 병합 → `Float32Array` → 100 samples/sec의 `number[]` 샘플
3. `WaveformData { sampleRate, duration, samples }`로 renderer에 반환
4. `useWaveform` 훅이 Canvas 엘리먼트의 픽셀 열마다 min/max 엔벨로프를 렌더링

### 세그먼트 모델

```typescript
interface Segment {
  id: string            // useId() 기반, 세션 내 고유
  start: number         // 초 단위
  end: number           // 초 단위
  source: 'manual' | 'auto'
  exportSelected: boolean
}
```

세그먼트는 항상 `start` 기준으로 정렬됩니다. 최소 길이: `MIN_SEGMENT_DURATION = 0.5s` (`editor-utils.ts`에서 강제). 겹침 처리는 아직 미구현.

---

## 코드 컨벤션

### 파일 및 네이밍

| 종류           | 규칙                                           | 예시                                  |
| -------------- | ---------------------------------------------- | ------------------------------------- |
| React 컴포넌트 | `PascalCase.tsx` + `PascalCase.module.css` | `Editor.tsx`, `Editor.module.css` |
| 훅             | `use*.ts`                                    | `useWaveform.ts`                    |
| 유틸리티       | `kebab-case.ts`                              | `editor-utils.ts`                   |
| IPC 채널       | `namespace:action`                           | `waveform:extract`                  |
| 타입           | `PascalCase` 인터페이스                      | `Segment`, `WaveformData`         |

### TypeScript

- 객체 형태에는 `type` 대신 `interface`를 사용합니다.
- `as` 캐스트와 non-null 단언(`!`)을 피합니다. 대신 가드 절을 사용합니다.
- 공유 타입은 `src/renderer/src/types/index.ts`에 둡니다 — main이나 preload에 중복하지 않습니다.
- IPC 핸들러 응답 형태: `{ ok: boolean; error?: string }` 또는 타입이 지정된 페이로드 유니온.

### React

- 프로젝트 업데이트는 불변으로: 항상 `project`를 spread하고 변경된 필드만 교체합니다.
- `useEffect`의 이벤트 리스너는 반드시 클린업 함수를 반환해야 합니다.
- 자식 컴포넌트에 전달되거나 키보드 리스너에 사용되는 핸들러에는 `useCallback`을 사용합니다.

---

## 로깅

### 개발 로그 버퍼 (구현 완료)

메인 프로세스에서 모든 ffmpeg 명령어를 인메모리 로그 버퍼에 기록합니다. 최대 100개 유지 (FIFO).

```typescript
interface LogEntry {
  timestamp: string       // ISO 8601
  command: string         // ffmpeg 전체 커맨드라인
  stderr: string          // ffmpeg stderr 출력 (최대 4000자)
  exitCode: number | null // 0=성공, non-zero=실패, null=에러
}
```

- **수집 위치:** `runFfmpeg()` 헬퍼 + waveform 청크 spawn + analysis spawn
- **조회:** `log:get` IPC → renderer에서 `jamcut.getLogs()` 호출
- **UI:** Editor 상단 바의 `log` 버튼 → 로그 모달 (최신순, stderr 접기/펼치기)

### 콘솔 로깅

`console.log`는 스파이크/벤치마크 측정에만 허용됩니다 (`[spike]` 접두사 사용).

---

## 테스트

Vitest가 구성되어 있습니다. 테스트 파일은 소스 옆에 위치합니다: `editor-utils.ts` 옆에 `editor-utils.test.ts`.

순수 유틸리티 함수만 단위 테스트가 필요합니다. React 컴포넌트 동작과 IPC 핸들러는 현재 테스트하지 않습니다.

---

## 핵심 제약사항

- **클라우드 없음.** 모든 것이 로컬에서 실행됩니다. 앱 코드에 네트워크 호출 없음.
- **Windows 우선.** `<video src>`에 전달하기 전에 백슬래시를 처리하기 위해 `toVideoFileUrl()`(`editor-utils.ts`)을 사용합니다.
- **ffmpeg-static**은 npm을 통해 번들됩니다. spawn 전에 항상 `if (!ffmpegPath)`를 확인합니다.
- **내보내기 파이프라인:** 두 가지 모드 지원. **빠른 컷** (기본값, `-c copy` 스트림 복사) — 즉시 완료, 키프레임 경계에서 약간의 부정확 허용. **정밀 컷** (`libx264` 재인코딩) — 프레임 정확, 느림. ExportModal에서 모드를 선택할 수 있습니다.
- **내보내기 취소:** 진행 중 취소 가능. `export:cancel` IPC → `activeProcesses`에서 ffmpeg kill → `exportCancelled` 플래그로 catch에서 감지.

---

## Checkpoint 규칙

아래 상황에서는 코드를 변경하기 **전에** git checkpoint(커밋)를 먼저 만듭니다.

- 새로운 모듈이나 파일을 3개 이상 추가하는 경우
- 기존 아키텍처 패턴을 변경하는 경우 (예: IPC 채널 구조 변경, 상태 관리 방식 변경)
- 파일 구조를 재배치하는 경우 (디렉토리 이동, 파일 이름 변경)
- 외부 패키지를 새로 추가하는 경우

**checkpoint 커밋 메시지 형식:**

```
checkpoint: {변경 예정 내용 요약}
```

예: `checkpoint: before segment overlap detection implementation`

> **왜?** 큰 변경이 실패했을 때 깨끗한 상태로 돌아갈 수 있어야 합니다. checkpoint 없이 큰 변경을 하면 롤백이 어려워집니다.

---

## 작업 완료 체크리스트

Claude Code가 코드를 생성하거나 수정한 후, 아래 항목을 모두 확인해야 합니다. **체크리스트를 통과하지 못한 작업은 완료로 간주하지 않습니다.**

### 1. 원칙 위반 확인

- [ ] "변하지 않는 원칙" 4가지를 위반하는 코드가 없는가?
- [ ] "현재 방식" 항목을 사용자 승인 없이 변경하지 않았는가?

### 2. 빌드 확인

- [ ] `npm run build`가 에러 없이 완료되는가?
- [ ] TypeScript 컴파일 에러가 없는가?

### 3. 테스트 확인

- [ ] `npm run test`가 모두 통과하는가?
- [ ] 순수 함수를 추가/수정했다면, 해당 함수의 테스트를 추가/수정했는가?
- [ ] 기존 테스트를 깨뜨리지 않았는가?

### 4. 기능 동작 확인

- [ ] 변경한 기능이 의도대로 동작하는지 시나리오를 설명할 수 있는가?
- [ ] 엣지 케이스(빈 배열, null, 0초 영상 등)를 고려했는가?

### 5. 코드 품질

- [ ] 새로운 IPC 채널을 추가했다면, `namespace:action` 네이밍을 따르는가?
- [ ] 새로운 IPC 채널을 추가했다면, preload에도 노출했는가?
- [ ] 공유 타입을 추가했다면 `types/index.ts`에 정의했는가?
- [ ] `as` 캐스트나 `!` 단언을 사용하지 않았는가?
