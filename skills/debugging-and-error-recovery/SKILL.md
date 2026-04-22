---
name: debugging-and-error-recovery
description: 체계적 근본 원인 디버깅을 안내한다. 테스트 실패, 빌드 깨짐, 동작이 기대와 다를 때, 예상치 못한 에러를 만났을 때 사용. 추측 대신 체계적 접근이 필요할 때 사용.
---
# Debugging and Error Recovery

## 개요

구조화된 트리아지를 통한 체계적 디버깅. 뭔가 깨지면, 기능 추가를 멈추고, 증거를 보존하고, 구조화된 프로세스로 근본 원인을 찾아 수정한다. 추측은 시간 낭비다.

## 언제 사용하나

- 코드 변경 후 테스트 실패
- 빌드 깨짐
- 런타임 동작이 기대와 다름
- 버그 리포트 도착
- 로그나 콘솔에 에러 발생
- 이전에 동작하던 것이 멈춤

## Stop-the-Line 규칙

예상치 못한 일이 발생하면:

```
1. 멈추기   — 기능 추가나 변경 중단
2. 보존하기 — 에러 출력, 로그, 재현 단계 보존
3. 진단하기 — 트리아지 체크리스트 사용
4. 수정하기 — 근본 원인 수정
5. 방어하기 — 재발 방지
6. 재개하기 — 검증 통과 후에만 재개
```

**실패하는 테스트나 깨진 빌드를 지나쳐 다음 기능 작업을 하지 않는다.** 에러는 쌓인다.

## 트리아지 체크리스트

순서대로 진행한다. 단계를 건너뛰지 않는다.

### Step 1: 재현

실패를 안정적으로 재현한다. 재현할 수 없으면 확신 있게 수정할 수 없다.

```bash
# 특정 실패 테스트 실행
cd jamcut-app && npm run test -- --run -t "테스트 이름"

# 상세 출력으로 실행
cd jamcut-app && npm run test -- --run --reporter=verbose

# 격리 실행 (테스트 오염 배제)
cd jamcut-app && npm run test -- --run src/renderer/src/lib/editor-utils.test.ts
```

### Step 2: 위치 파악

실패가 어디서 발생하는지 좁힌다:

```
어느 레이어가 실패하는가?
├── Main 프로세스      → ffmpeg stderr, IPC 핸들러 로그 확인
│   ├── ffmpeg spawn 실패? → 로그 버퍼 확인 (jamcut.getLogs())
│   ├── IPC 핸들러 에러? → { ok: false, error } 응답 확인
│   └── 파일 시스템 에러? → 경로, 권한, 존재 여부 확인
│
├── Preload            → contextBridge 노출 확인
│   └── window.jamcut에 메서드 있는지 확인
│
├── Renderer (React)   → 콘솔, 상태, 렌더링 확인
│   ├── 상태 업데이트 문제? → App.tsx/Editor.tsx의 state 흐름 추적
│   ├── 이벤트 핸들러? → useCallback 의존성 배열 확인
│   └── useEffect 클린업? → 리스너 누수 확인
│
├── 순수 유틸리티      → editor-utils, analysis-utils
│   └── 입력/출력 직접 확인 (가장 디버깅하기 쉬움)
│
└── ffmpeg 자체        → stderr 출력, exit code 확인
    ├── 코덱 미지원? → ffmpeg -codecs로 확인
    ├── 파일 경로 문제? → Windows 백슬래시, 공백 처리 확인
    └── 인자 형식 에러? → 로그 버퍼의 command 필드 확인
```

### Step 3: 최소화

최소한의 실패 케이스를 만든다:

- 관련 없는 코드/설정을 제거하여 버그만 남김
- 입력을 실패를 유발하는 가장 작은 예제로 단순화
- 테스트를 문제를 재현하는 최소한으로 축소

### Step 4: 근본 원인 수정

증상이 아닌 기저 문제를 수정한다:

```
증상: "Export된 영상에 마지막 세그먼트가 누락"

증상 수정 (나쁨):
  → UI에서 마지막 세그먼트를 강제 포함하는 조건문 추가

근본 원인 수정 (좋음):
  → concat 파일 리스트 생성 시 off-by-one 에러
  → buildConcatList() 함수의 인덱스 로직 수정
```

"왜 이게 발생하는가?"를 실제 원인에 도달할 때까지 묻는다.

### Step 5: 재발 방지

이 특정 실패를 잡는 테스트를 작성한다:

```typescript
// 버그: 파일 경로에 공백이 있으면 ffmpeg가 실패
it('공백이 포함된 경로를 올바르게 처리한다', () => {
  const args = buildFfmpegArgs({
    input: 'C:\\Users\\내 이름\\합주 영상.mp4',
    output: 'C:\\Users\\내 이름\\output.mp4',
  });
  // 경로가 따옴표로 감싸졌는지 또는 올바르게 이스케이프되었는지 확인
  expect(args).toContain('C:\\Users\\내 이름\\합주 영상.mp4');
});
```

### Step 6: End-to-End 검증

수정 후 전체 시나리오를 검증한다:

```bash
# 특정 테스트 실행
cd jamcut-app && npm run test -- --run -t "관련 테스트"

# 전체 테스트 스위트 (회귀 확인)
cd jamcut-app && npm run test -- --run

# 타입 체크
cd jamcut-app && npx tsc --noEmit

# 수동 확인 (해당 시)
cd jamcut-app && npm run dev
```

## JamCut 특화 에러 패턴

### ffmpeg 에러 트리아지

```
ffmpeg 에러:
├── Exit code non-zero
│   ├── 로그 버퍼 확인 → jamcut.getLogs()
│   ├── stderr에 "No such file" → 입력 경로 확인, Windows 경로 변환 확인
│   ├── stderr에 "Invalid data" → 파일 손상 또는 지원 안 되는 코덱
│   ├── stderr에 "Permission denied" → 출력 경로 쓰기 권한
│   └── stderr에 "already exists" → 덮어쓰기 플래그 (-y) 확인
│
├── 프로세스 spawn 실패
│   ├── ffmpegPath가 null → ffmpeg-static 설치 확인
│   ├── ENOENT → 바이너리 경로 확인
│   └── EACCES → 실행 권한 확인
│
└── 무응답 / 타임아웃
    ├── 파이프 버퍼 가득 참? → stdio 설정 확인
    └── 무한 루프 인코딩? → 입력 파일 무결성 확인
```

### IPC 에러 트리아지

```
IPC 에러:
├── "An object could not be cloned" → 직렬화 불가능 객체 반환 중
│   └── Buffer, 함수, 클래스 인스턴스를 순수 객체/배열로 변환
│
├── Renderer에서 undefined 반환 → preload에 메서드 노출 확인
│   └── preload/index.ts의 contextBridge 확인
│
├── { ok: false, error: "..." } → 핸들러 내부 에러
│   └── 에러 메시지에서 원인 파악
│
└── 핸들러 미등록 → channel 이름 오타
    └── main/index.ts의 ipcMain.handle 이름과 preload 호출 이름 대조
```

### Waveform 파이프라인 에러

```
Waveform 에러:
├── 빈 결과 (samples = [])
│   ├── ffmpeg가 오디오 트랙을 찾지 못함 → 영상에 오디오 있는지 확인
│   └── 청크 분할 계산 오류 → 영상 duration 파싱 확인
│
├── NaN/Infinity 값
│   ├── Float32Array 파싱 에러 → 바이트 정렬 확인
│   └── 0으로 나누기 → sampleRate 또는 duration이 0인지 확인
│
└── Canvas 렌더링 안 됨
    ├── useWaveform 훅에 data가 전달되었는지 확인
    ├── Canvas 엘리먼트 크기 확인 (0px이면 렌더링 안 됨)
    └── min/max 엔벨로프 계산 로직 확인
```

### Windows 경로 문제

```
경로 에러:
├── <video src>에서 재생 안 됨
│   └── toVideoFileUrl() 사용 확인 — 백슬래시 → file:/// URL 변환
│
├── ffmpeg에서 "No such file"
│   ├── 경로에 한글/특수문자 → 따옴표 처리 확인
│   └── 상대 경로 사용 중 → 절대 경로로 변환
│
└── workspace 경로 에러
    ├── .bandcut/ 디렉토리 생성 확인
    └── project.json의 상대 경로가 올바른지 확인
```

## 안전한 폴백 패턴

시간 압박 시 안전한 폴백을 사용한다:

```typescript
// 안전한 기본값 + 경고 (크래시 대신)
// JamCut 패턴: 프록시 실패 시 원본 재생 유지
async function loadVideo(sourcePath: string, proxyPath: string | null) {
  if (proxyPath) {
    try {
      await verifyFile(proxyPath);
      return proxyPath; // 프록시 사용
    } catch {
      console.warn('프록시 로드 실패, 원본 사용');
    }
  }
  return sourcePath; // 원본으로 폴백
}
```

## 로그 버퍼 활용

JamCut에는 이미 ffmpeg 로그 버퍼가 구현되어 있다. 디버깅 시 적극 활용한다:

```typescript
// Renderer에서 로그 조회
const logs = await window.jamcut.getLogs();

// 각 LogEntry 확인
// { timestamp, command, stderr, exitCode }

// exitCode가 null이면 spawn 자체 에러
// exitCode가 non-zero면 ffmpeg 실행 에러
// stderr에서 구체적 원인 파악
```

## 흔한 합리화

| 합리화                               | 현실                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| "버그가 뭔지 알아, 그냥 수정할게"    | 70%는 맞을 수 있다. 나머지 30%에 시간이 든다. 먼저 재현하라.                          |
| "실패하는 테스트가 아마 잘못된 거다" | 그 가정을 검증하라. 테스트가 잘못됐으면 테스트를 수정하라. 그냥 건너뛰지 마라.        |
| "다음 커밋에서 수정할게"             | 지금 수정하라. 다음 커밋은 이 위에 새 버그를 도입한다.                                |
| "이건 불안정한 테스트야, 무시해"     | 불안정한 테스트는 실제 버그를 가린다. 불안정함을 수정하거나 간헐적인 이유를 이해하라. |
| "ffmpeg가 가끔 그냥 실패해"          | ffmpeg는 결정적이다. 같은 입력에 같은 결과를 낸다. 입력이나 환경이 다른 것이다.       |

## 레드 플래그

- 실패하는 테스트를 건너뛰고 새 기능 작업
- 버그를 재현하지 않고 수정 추측
- 근본 원인 대신 증상 수정
- "이제 동작해"인데 뭐가 바뀌었는지 이해 못함
- 버그 수정 후 회귀 테스트 미추가
- 디버깅 중 관련 없는 여러 변경 (수정을 오염시킴)

## 검증

버그 수정 후:

- [ ] 근본 원인이 파악되고 문서화됨
- [ ] 수정이 증상이 아닌 근본 원인을 해결
- [ ] 수정 없이 실패하는 회귀 테스트 존재
- [ ] 기존 모든 테스트 통과
- [ ] 빌드 성공
- [ ] 원래 버그 시나리오가 end-to-end 검증됨
