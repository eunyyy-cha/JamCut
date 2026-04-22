# 🎸 JamCut

> **"2시간 합주 영상을 10분 만에 정리하는 도구"**
>
> 합주는 2시간, 편집은 2시간... 그래서 밴드가 해체되는 거잖아요.

---

## 뭐하는 앱이에요?

긴 합주 영상에서 **"오 이 부분 진짜 잘 쳤다"** 싶은 구간만 골라 하이라이트 영상으로 만들어주는 로컬 데스크톱 편집 도구입니다.

```
Before:  [-------2시간짜리 미간 찌푸림-------]
After:   [✨10분 하이라이트✨]
```

AI가 대신 편집해주는 게 아닙니다. 당신이 편집하되, **훨씬 빠르게** 할 수 있도록 도와줍니다. 자동은 어시스트, 결정은 당신이.

---

## 왜 만들었냐면

합주 영상 편집 프로세스:

1. 영상 촬영 (2시간)
2. 영상 전체 다시 보기 (또 2시간)
3. "아 이 부분이었나..." (+ 30분)
4. 컷 편집 (+ 1시간)
5. 드래그 실수로 타임라인 날림 (+ 10분 멘탈 회복)

**총 편집 시간: 영상 길이의 2배**

이걸 **10~20분**으로 줄이는 게 목표입니다.

---

## 주요 기능

- **파형 시각화** — 2시간 영상을 보지 않아도 어디가 연주 구간인지 한눈에
- **자동 후보 감지** — 에너지가 있는 구간을 알아서 표시 (최종 결정은 당신이)
- **키보드 우선 편집** — `I`, `O`, `Enter`만 알면 됩니다
- **프록시 재생** — 4K 원본도 부드럽게 (로컬에서 다운스케일)
- **자동 저장** — 합주보다 먼저 중단될 일 없음

### 키보드 단축키

| 키              | 동작            |
| --------------- | --------------- |
| `Space`       | 재생 / 일시정지 |
| `I`           | 구간 시작점     |
| `O`           | 구간 종료점     |
| `Enter`       | 구간 확정       |
| `Delete`      | 구간 삭제       |
| `←` / `→` | 5초 이동        |
| `J` / `L`   | 배속 조절       |

---

## 철학

- **로컬 온리.** 당신의 연습 영상은 클라우드에 올라가지 않습니다. 스트리밍 서비스도, 유튜브 자동 업로드도 없어요. 합주 때 박자 틀린 거 아무도 모릅니다.
- **자동은 어시스트, 편집은 사람이.** AI가 고른 구간이 마음에 안 들면 그냥 지우세요.
- **빠른 탐색 > 예쁜 UI.** 파형이 잘 보이는 게 그라데이션 애니메이션보다 중요합니다.

---

## 기술 스택

- **Electron** — 데스크톱 앱 (Windows 우선)
- **React + Vite** — UI
- **FFmpeg** — 파형 추출, 프록시 생성, 영상 export (로컬 바이너리, 네트워크 없음)
- **Vitest** — 테스트

---

## 시작하기

```bash
cd jamcut-app
npm install
npm run dev
```

빌드:

```bash
npm run build
```

테스트:

```bash
npm run test
```

---

## 워크스페이스 구조

영상을 열면 옆에 `.bandcut/` 폴더가 생깁니다:

```
합주_20260320.bandcut/
├── project.json     ← 세그먼트, 경로 자동 저장
└── media/
    ├── proxy.mp4    ← 재생용 저해상도 사본
    └── waveform.json
```

원본 영상은 절대 건드리지 않습니다.

---

## 디렉토리 구조

```
JamCut/
├── README.md
├── CLAUDE.md                        ← Claude Code 가이드
├── docs/
│   ├── DESIGN.md                    ← 설계 문서
│   └── PRD.md                       ← 제품 요구사항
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
                │   ├── Editor.module.css
                │   ├── EmptyScreen.tsx      ← 파일 선택 화면
                │   ├── EmptyScreen.module.css
                │   ├── ProcessingScreen.tsx ← waveform 추출 진행 화면
                │   └── ProcessingScreen.module.css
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


---

*합주는 더 자주, 편집은 더 빠르게.*
