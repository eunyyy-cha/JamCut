---
name: test-design
description: 테스트 전략을 체계적으로 설계한다. 새 모듈이나 기능을 추가할 때, 기존 코드의 테스트 커버리지를 확장할 때, "뭘 테스트해야 하지?"라는 질문이 들 때 사용. test-driven-development 스킬과 함께 사용한다.
---

# Test Design

## 개요

무엇을 테스트할지, 어떻게 테스트할지, 어디까지 테스트할지를 체계적으로 설계한다. `test-driven-development` 스킬이 "테스트를 먼저 작성하라"는 실행 규율이라면, 이 스킬은 "어떤 테스트를 작성할 것인가"라는 설계 판단을 다룬다.

## 언제 사용하나

- 새 모듈이나 유틸리티 함수를 추가할 때
- 기존 코드의 테스트 커버리지를 확장할 때
- "이거 테스트해야 하나?" 판단이 필요할 때
- 테스트 파일 구조를 잡을 때
- ffmpeg 파이프라인처럼 테스트하기 어려운 코드를 다룰 때

**사용하지 않을 때:** 이미 테스트 패턴이 확립된 함수에 단순 케이스를 추가할 때 — 그때는 기존 패턴을 따르면 된다.

## 테스트 설계 프로세스

### Step 1: 테스트 대상 분류

코드를 먼저 네 가지 레이어로 분류한다. 각 레이어마다 테스트 전략이 다르다.

```
┌─────────────────────────────────────────────────────┐
│  레이어 A: 순수 로직                                  │
│  입력 → 출력, 사이드 이펙트 없음                      │
│  → 단위 테스트 (반드시)                               │
├─────────────────────────────────────────────────────┤
│  레이어 B: 추출 가능한 로직                           │
│  현재 사이드 이펙트와 섞여 있지만 분리 가능            │
│  → 순수 함수로 추출 후 단위 테스트                    │
├─────────────────────────────────────────────────────┤
│  레이어 C: 통합 로직                                  │
│  IPC, ffmpeg spawn, 파일 시스템                       │
│  → 수동 검증 + 로그 기반 확인                         │
├─────────────────────────────────────────────────────┤
│  레이어 D: UI 바인딩                                  │
│  React 컴포넌트, 이벤트 핸들러, Canvas 렌더링         │
│  → 수동 검증 (현재 범위)                              │
└─────────────────────────────────────────────────────┘
```

**핵심 원칙: 레이어 B를 레이어 A로 끌어올린다.** 테스트할 수 없는 코드에서 테스트할 수 있는 부분을 분리하는 것이 테스트 설계의 핵심이다.

### Step 2: 테스트 케이스 도출

함수 하나를 테스트할 때, 다음 네 가지 관점에서 케이스를 도출한다:

```
┌─────────────────────────────────────────┐
│  1. 정상 경로 (Happy Path)              │
│     가장 일반적인 사용 시나리오          │
│                                         │
│  2. 경계값 (Boundary)                   │
│     최소, 최대, 딱 경계인 값             │
│                                         │
│  3. 에러 경로 (Error Path)              │
│     잘못된 입력, 누락, 예외 상황         │
│                                         │
│  4. 특수 케이스 (Edge Case)             │
│     빈 배열, 0, 음수, 매우 긴 값 등     │
└─────────────────────────────────────────┘
```

### Step 3: 테스트 파일 구조화

테스트를 논리적 그룹으로 조직한다:

```typescript
describe('모듈이름', () => {

  describe('함수이름', () => {
    // 정상 경로
    it('기본 입력으로 기대 결과를 반환한다', () => {});
    it('여러 항목이 있을 때 올바르게 처리한다', () => {});

    // 경계값
    it('최소값에서 올바르게 동작한다', () => {});
    it('최대값에서 올바르게 동작한다', () => {});

    // 에러 경로
    it('잘못된 입력에 대해 적절히 처리한다', () => {});
    it('누락된 필드에 대해 기본값을 사용한다', () => {});

    // 특수 케이스
    it('빈 배열을 처리한다', () => {});
  });

  describe('다른함수', () => {
    // 같은 패턴 반복
  });
});
```

## JamCut 테스트 매트릭스

### 레이어 A: 이미 테스트 중 (유지 및 확장)

| 모듈 | 함수 | 테스트해야 할 것 |
|------|------|-----------------|
| `editor-utils.ts` | `addSegment` | 정렬 유지, 최소 길이 검증, id 생성, 중복 방지 |
| `editor-utils.ts` | `removeSegment` | 존재하는 id, 존재하지 않는 id, 마지막 세그먼트 삭제 |
| `editor-utils.ts` | `updateSegment` | 부분 업데이트, start/end 스왑, 최소 길이 재검증 |
| `editor-utils.ts` | `toVideoFileUrl` | Windows 백슬래시, 공백 포함 경로, 한글 경로, UNC 경로 |
| `analysis-utils.ts` | 분석 결과 파싱 | 정상 결과, 빈 결과, 비정상 포맷 |

**각 함수의 테스트 케이스 도출 예시 — `addSegment`:**

```typescript
describe('addSegment', () => {
  // 정상 경로
  it('세그먼트를 추가하고 start 기준으로 정렬한다', () => {});
  it('manual source로 세그먼트를 생성한다', () => {});
  it('exportSelected를 true로 기본 설정한다', () => {});

  // 경계값
  it('정확히 MIN_SEGMENT_DURATION 길이인 세그먼트를 허용한다', () => {});
  it('start가 0인 세그먼트를 허용한다', () => {});
  it('기존 세그먼트 사이에 새 세그먼트를 정렬 위치에 삽입한다', () => {});

  // 에러 경로
  it('MIN_SEGMENT_DURATION보다 짧은 세그먼트를 거부한다', () => {});
  it('start가 end보다 큰 경우를 처리한다', () => {});
  it('음수 시간값을 처리한다', () => {});

  // 특수 케이스
  it('빈 세그먼트 배열에 첫 세그먼트를 추가한다', () => {});
  it('start === end인 세그먼트를 거부한다 (길이 0)', () => {});
});
```

### 레이어 B: 추출하여 테스트해야 할 것 (확장 대상)

현재 main/index.ts나 컴포넌트 안에 섞여 있지만, 순수 함수로 뽑아내면 테스트할 수 있는 로직들:

#### B-1. ffmpeg 명령어 구성

```
현재: main/index.ts의 IPC 핸들러 안에 인라인으로 ffmpeg 인자 구성
목표: 순수 함수로 추출 → 단위 테스트

추출 대상:
├── buildWaveformArgs(input, chunkIndex, totalChunks)
│   → ['-i', path, '-f', 'f32le', ...] 반환
│   테스트: 청크 분할 계산, 경로 처리, 포맷 인자
│
├── buildProxyArgs(input, output, resolution)
│   → ['-i', path, '-vf', 'scale=...', ...] 반환
│   테스트: 해상도 계산, 코덱 선택, ultrafast 프리셋
│
├── buildExportArgs(input, segment, mode)
│   → ['-ss', start, '-to', end, ...] 반환
│   테스트: 빠른 컷(-c copy) vs 정밀 컷(libx264), 시간 포맷
│
└── buildConcatList(segments, inputPath)
│   → concat 프로토콜용 파일 리스트 문자열 반환
    테스트: 세그먼트 순서, 경로 이스케이프, 빈 세그먼트 목록
```

**추출 패턴:**

```typescript
// Before (main/index.ts 안에 묻힘)
ipcMain.handle('export:run', async (event, options) => {
  const args = ['-ss', String(options.start), '-to', String(options.end), ...];
  // ... spawn ffmpeg
});

// After (순수 함수로 추출)
// lib/ffmpeg-args.ts
export function buildExportArgs(options: ExportOptions): string[] {
  const args = ['-ss', String(options.start), '-to', String(options.end)];
  if (options.mode === 'fast') {
    args.push('-c', 'copy');
  } else {
    args.push('-c:v', 'libx264', '-preset', 'medium');
  }
  return args;
}

// lib/ffmpeg-args.test.ts
describe('buildExportArgs', () => {
  it('빠른 컷 모드에서 -c copy를 사용한다', () => {
    const args = buildExportArgs({ start: 10, end: 20, mode: 'fast' });
    expect(args).toContain('-c');
    expect(args).toContain('copy');
  });

  it('정밀 컷 모드에서 libx264를 사용한다', () => {
    const args = buildExportArgs({ start: 10, end: 20, mode: 'precise' });
    expect(args).toContain('libx264');
  });

  it('시작/종료 시간을 문자열로 변환한다', () => {
    const args = buildExportArgs({ start: 65.5, end: 130.2, mode: 'fast' });
    expect(args).toContain('65.5');
    expect(args).toContain('130.2');
  });
});
```

#### B-2. 프로젝트 직렬화

```
추출 대상:
├── serializeProject(project, workspacePath)
│   → project.json에 쓸 객체 반환
│   테스트: 절대→상대 경로 변환, 필드 필터링, 순환 참조 방지
│
├── deserializeProject(json, workspacePath)
│   → Project 객체 반환
│   테스트: 상대→절대 경로 복원, 누락 필드 기본값, 잘못된 JSON
│
└── migrateProject(oldJson, targetVersion)
    → 최신 스키마의 Project 반환
    테스트: v1→v2 마이그레이션, 미지원 버전 에러
```

#### B-3. 시간/포맷 유틸리티

```
추출 대상:
├── formatTimecode(seconds) → "01:23:45.678"
│   테스트: 0초, 59.999초, 3600초, 음수, NaN
│
├── parseTimecode("01:23:45.678") → seconds
│   테스트: 정상 포맷, 시간 생략, 잘못된 문자열
│
├── framesToSeconds(frames, fps) → seconds
│   테스트: 30fps, 60fps, 0 프레임, 분수 fps
│
└── clampToRange(value, min, max) → clamped
    테스트: 범위 내, 미만, 초과, min===max
```

#### B-4. Waveform 데이터 처리

```
추출 대상:
├── mergeChunks(chunks: Float32Array[]) → Float32Array
│   테스트: 단일 청크, 4개 청크 병합, 빈 청크, 길이 불일치
│
├── downsample(samples, targetRate) → number[]
│   테스트: 비율 계산, 마지막 불완전 윈도우, 빈 입력
│
└── computeEnvelope(samples, pixelWidth) → { min, max }[]
    테스트: 샘플 < 픽셀, 샘플 > 픽셀, 균일 값, NaN 포함
```

### 레이어 C & D: 테스트하지 않는 것 (현재 범위)

| 레이어 | 대상 | 검증 방법 |
|--------|------|----------|
| C | `ipcMain.handle` 등록/호출 | `npm run dev`로 수동 확인 |
| C | ffmpeg spawn + 프로세스 관리 | 로그 버퍼(`jamcut.getLogs()`)로 확인 |
| C | 파일 시스템 읽기/쓰기 | 워크스페이스 파일 존재 여부 수동 확인 |
| D | React 컴포넌트 렌더링 | `npm run dev`로 시각적 확인 |
| D | Canvas waveform 렌더링 | 화면에서 시각적 확인 |
| D | 키보드 단축키 바인딩 | 수동 키 입력 테스트 |

## 테스트 케이스 도출 체크리스트

새 함수를 작성할 때 이 체크리스트를 거친다:

```
□ 정상 경로
  □ 가장 일반적인 입력으로 기대 출력이 나오는가?
  □ 여러 항목/반복 호출에서 일관된가?

□ 경계값
  □ 최소 허용 값 (0, 빈 문자열, MIN_SEGMENT_DURATION)
  □ 최대 허용 값 (2시간 = 7200초, 매우 긴 파일명)
  □ 경계 직전/직후 값 (0.49초 vs 0.5초)

□ 에러 경로
  □ 필수 인자 누락/undefined/null
  □ 타입이 잘못된 입력 (문자열 대신 숫자)
  □ 범위 밖의 값 (음수 시간, end < start)

□ 특수 케이스
  □ 빈 배열/빈 문자열
  □ 단일 항목 배열
  □ NaN, Infinity, -0
  □ 매우 작은 부동소수점 차이 (0.1 + 0.2 !== 0.3)
  □ Windows 경로 (백슬래시, 한글, 공백, 특수문자)
```

## 테스트 파일 배치 규칙

```
소스 파일 옆에 테스트를 둔다:

src/renderer/src/lib/
├── editor-utils.ts
├── editor-utils.test.ts      ← 바로 옆
├── analysis-utils.ts
├── analysis-utils.test.ts    ← 바로 옆
├── ffmpeg-args.ts             ← 새로 추출
├── ffmpeg-args.test.ts        ← 새로 추가
├── format-utils.ts            ← 새로 추출
└── format-utils.test.ts       ← 새로 추가
```

**새 유틸리티 모듈을 만들면 테스트 파일도 함께 만든다.** 테스트 파일 없는 유틸리티는 커밋하지 않는다.

## 추출 패턴 가이드

"이건 테스트 못 해"라는 말이 나오면, 추출을 시도한다:

```
테스트하기 어려운 함수
│
├── 사이드 이펙트가 있는가?
│   └── YES → 순수 로직을 분리한다
│       │
│       │   // Before: 사이드 이펙트와 로직이 섞임
│       │   async function exportSegments(segments, outputPath) {
│       │     const args = buildArgs(segments);  // ← 순수 로직
│       │     await spawnFfmpeg(args);            // ← 사이드 이펙트
│       │   }
│       │
│       │   // After: 순수 로직 추출
│       │   function buildArgs(segments): string[] { ... }  // 테스트 가능!
│       │   async function exportSegments(segments, outputPath) {
│       │     const args = buildArgs(segments);
│       │     await spawnFfmpeg(args);
│       │   }
│       │
│       └── 순수 함수만 테스트한다. spawn은 수동 검증.
│
├── DOM/Canvas에 의존하는가?
│   └── YES → 계산 로직을 분리한다
│       │
│       │   // Before: Canvas에 직접 그림
│       │   function renderWaveform(canvas, data) {
│       │     const envelope = computeEnvelope(data, canvas.width);  // ← 순수
│       │     ctx.fillRect(...);                                      // ← DOM
│       │   }
│       │
│       │   // After: 계산만 추출
│       │   function computeEnvelope(data, width): Envelope[] { ... }  // 테스트 가능!
│       │
│       └── 계산 함수만 테스트한다. 렌더링은 시각적 확인.
│
└── IPC를 통해서만 호출되는가?
    └── YES → 핸들러의 비즈니스 로직을 추출한다
        │
        │   // Before: IPC 핸들러 안에 로직이 묻힘
        │   ipcMain.handle('segment:validate', (e, seg) => {
        │     if (seg.end - seg.start < 0.5) return { ok: false };
        │     // ... 더 많은 검증
        │   });
        │
        │   // After: 검증 로직 추출
        │   function validateSegment(seg): ValidationResult { ... }  // 테스트 가능!
        │
        └── 비즈니스 로직만 테스트한다. IPC 래핑은 수동 검증.
```

## 점진적 테스트 확장 로드맵

현재 상태에서 체계적으로 확장하는 순서:

```
Phase 1: 기존 테스트 강화 (지금 바로)
├── editor-utils.test.ts에 경계값/에러 경로 케이스 추가
├── analysis-utils.test.ts에 에러 경로 케이스 추가
└── 각 함수마다 정상/경계/에러/특수 4가지 관점 적용

Phase 2: 추출 & 테스트 (다음 기능 구현 시)
├── ffmpeg 인자 구성 함수 추출 → ffmpeg-args.ts + test
├── 시간 포맷 유틸리티 추출 → format-utils.ts + test
└── 프로젝트 직렬화 로직 추출 → project-utils.ts + test

Phase 3: Waveform 로직 분리 (waveform 개선 시)
├── mergeChunks 순수 함수 추출 + test
├── downsample 순수 함수 추출 + test
└── computeEnvelope 순수 함수 추출 + test

Phase 4: (향후) 통합 테스트 검토
├── Electron 테스트 러너 도입 검토
└── IPC round-trip 테스트 검토
```

## 흔한 합리화

| 합리화 | 현실 |
|---|---|
| "이 함수는 너무 단순해서 테스트할 필요 없다" | 단순한 함수가 나중에 복잡해진다. 테스트가 동작 명세를 문서화한다. 3줄 함수라도 테스트 케이스 1개는 가치가 있다. |
| "ffmpeg 관련은 순수 함수로 뽑을 수 없다" | 거의 항상 뽑을 수 있다. 인자 구성, 경로 변환, 결과 파싱은 전부 순수 로직이다. spawn 자체만 사이드 이펙트다. |
| "경계값 테스트는 과하다" | 세그먼트 길이가 정확히 0.5초일 때, 시간이 정확히 0초일 때, 배열이 비었을 때 — 이런 곳에서 버그가 난다. |
| "정상 경로만 테스트하면 충분하다" | 사용자는 정상 경로만 밟지 않는다. 잘못된 파일, 빈 프로젝트, 이상한 경로는 반드시 온다. |
| "시간이 없어서 테스트 설계를 건너뛴다" | 설계 없이 테스트를 작성하면 중요한 케이스를 빠뜨리고, 불필요한 케이스에 시간을 쓴다. |
| "타입이 있으니까 잘못된 입력은 올 수 없다" | TypeScript 타입은 컴파일 타임 검증이다. 런타임에 JSON 파싱, 외부 데이터, 사용자 입력은 타입 경계를 넘는다. |

## 레드 플래그

- 정상 경로만 테스트하고 에러/경계 케이스 없음
- 테스트 파일 없는 유틸리티 모듈 커밋
- "테스트할 수 없다"면서 추출 시도 안 함
- 하나의 테스트에 여러 관심사를 검증 (it 이름과 실제 검증 불일치)
- 테스트가 구현 세부사항에 의존 (내부 변수명, 호출 순서)
- describe/it 구조 없이 플랫한 테스트 나열
- 비결정적 테스트 (Math.random, Date.now 의존)

## 검증

테스트 설계 완료 후:

- [ ] 각 함수에 정상/경계/에러/특수 관점의 케이스가 있음
- [ ] 테스트 파일이 소스 파일 옆에 위치
- [ ] describe/it 구조가 논리적으로 그룹화됨
- [ ] 테스트 이름이 검증하는 동작을 설명
- [ ] "테스트 불가" 코드에서 순수 로직 추출을 시도함
- [ ] 모든 테스트 통과: `cd jamcut-app && npm run test -- --run`
