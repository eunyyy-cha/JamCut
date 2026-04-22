# JamCut Engineering Skills

> agent-skills (https://github.com/addyosmani/agent-skills) 기반, JamCut에 맞게 커스터마이징.

AI 코딩 에이전트가 JamCut 개발 시 따르는 엔지니어링 워크플로우 스킬 모음.

## 스킬 목록

| 단계 | 스킬 | 트리거 |
|------|------|--------|
| **계획** | `planning-and-task-breakdown` | 스펙을 구현 가능한 태스크로 분해할 때 |
| **구현** | `incremental-implementation` | 2개+ 파일을 수정하는 기능 구현 시 |
| **검증** | `test-driven-development` | 로직 구현, 버그 수정, 동작 변경 시 |
| **테스트 설계** | `test-design` | 뭘 테스트할지, 테스트 커버리지 확장 시 |
| **디버깅** | `debugging-and-error-recovery` | 테스트 실패, 빌드 깨짐, 예상치 못한 에러 시 |
| **커밋** | `git-workflow-and-versioning` | 모든 코드 변경 시 (항상) |
| **메타** | `using-skills` | 어떤 스킬을 적용할지 결정할 때 |

## 사용법

### Claude Code에서

CLAUDE.md에 이미 스킬 디렉토리 참조가 포함되어 있습니다. 태스크 시작 시 에이전트가 자동으로 적용 가능한 스킬을 발견합니다.

### 수동 참조

대화에서 직접 참조할 수 있습니다:

```
"이 변경에 대해 incremental-implementation 스킬의 프로세스를 따라주세요."
"debugging-and-error-recovery 스킬로 이 에러를 트리아지해주세요."
```

## 프로젝트 구조

```
skills/
├── README.md                          ← 이 파일
├── using-skills/
│   └── SKILL.md                       ← 메타 스킬: 스킬 선택 가이드
├── planning-and-task-breakdown/
│   └── SKILL.md                       ← 계획 단계
├── incremental-implementation/
│   └── SKILL.md                       ← 구현 단계
├── test-driven-development/
│   └── SKILL.md                       ← 검증 단계 (TDD 실행 규율)
├── test-design/
│   └── SKILL.md                       ← 테스트 설계 (무엇을, 어떻게 테스트할지)
├── debugging-and-error-recovery/
│   └── SKILL.md                       ← 디버깅
└── git-workflow-and-versioning/
    └── SKILL.md                       ← 커밋 규율
```

## 원칙

1. **지식이 아닌 프로세스.** 각 스킬은 읽고 참고하는 문서가 아니라, 단계별로 따라가는 워크플로우다.
2. **변명 차단.** "나중에 테스트 추가할게" 같은 흔한 변명과 그에 대한 반박을 미리 포함한다.
3. **검증은 타협 없이.** 모든 스킬은 증거(테스트 통과, 빌드 성공 등)를 요구하는 검증 단계로 끝난다.
4. **JamCut 맞춤.** 일반론이 아니라 IPC 채널, ffmpeg 파이프라인, Electron 프로세스 경계에 맞춘 구체적 패턴.
