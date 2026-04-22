---
name: using-skills
description: 스킬을 발견하고 호출하는 메타 스킬. 세션 시작 시 또는 현재 태스크에 어떤 스킬이 적용되는지 파악해야 할 때 사용.
---

# Using Skills

## 개요

JamCut 프로젝트의 엔지니어링 워크플로우 스킬 모음. 각 스킬은 시니어 엔지니어가 따르는 특정 프로세스를 인코딩한다. 이 메타 스킬은 현재 태스크에 맞는 스킬을 발견하고 적용하는 데 도움을 준다.

## 스킬 선택

태스크가 도착하면, 개발 단계를 파악하고 해당 스킬을 적용한다:

```
태스크 도착
│
├── 스펙이 있고 태스크 분해 필요?  ──→ planning-and-task-breakdown
│
├── 코드 구현?  ──────────────────→ incremental-implementation
│   │
│   ├── 테스트 필요?  ────────────→ test-driven-development (함께 사용)
│   │
│   └── 뭘 테스트할지 설계 필요?  → test-design (함께 사용)
│
├── 버그/실패/예상치 못한 동작?  ──→ debugging-and-error-recovery
│
└── 코드 커밋?  ──────────────────→ git-workflow-and-versioning (항상)
```

## 스킬 조합

하나의 기능 구현에 여러 스킬이 적용될 수 있다. 일반적인 순서:

```
1. planning-and-task-breakdown  → 태스크로 분해
2. test-design                  → 무엇을 테스트할지 설계
3. incremental-implementation   → 슬라이스별 구현
4. test-driven-development      → 각 슬라이스를 테스트로 증명
5. git-workflow-and-versioning  → 각 슬라이스를 원자적으로 커밋
```

테스트 커버리지 확장 시:

```
1. test-design                  → 대상 분류, 케이스 도출, 추출 대상 파악
2. test-driven-development      → RED-GREEN-REFACTOR 사이클 실행
3. git-workflow-and-versioning  → 테스트 추가를 별도 커밋으로
```

버그 수정 시:

```
1. debugging-and-error-recovery → 체계적 트리아지
2. test-driven-development      → 재현 테스트 작성 (증명 패턴)
3. git-workflow-and-versioning  → 수정을 원자적으로 커밋
```

## 공통 행동 규칙

모든 스킬에 걸쳐 항상 적용되는 규칙:

### 가정 표면화

비자명한 것을 구현하기 전에, 가정을 명시적으로 진술한다:

```
내가 세우는 가정:
1. [요구사항에 대한 가정]
2. [아키텍처에 대한 가정]
3. [범위에 대한 가정]
→ 지금 수정하지 않으면 이 가정으로 진행합니다.
```

### 불일치 시 멈추기

모순, 충돌하는 요구사항, 불명확한 명세를 만나면:

```
멈추기. 추측으로 진행하지 않는다.
구체적인 혼란을 명명한다.
트레이드오프를 제시하거나 명확화 질문을 한다.
해결될 때까지 기다린다.
```

### 검증은 비타협적

모든 스킬에 검증 단계가 있다. 태스크는 검증을 통과해야 완료다. "맞는 것 같다"는 절대 충분하지 않다 — 증거가 있어야 한다 (통과하는 테스트, 빌드 출력, 런타임 데이터).

## JamCut 검증 명령어

```bash
# 테스트
cd jamcut-app && npm run test -- --run

# 타입 체크
cd jamcut-app && npx tsc --noEmit

# 개발 서버 (수동 확인)
cd jamcut-app && npm run dev

# 빌드
cd jamcut-app && npm run build

# 특정 테스트
cd jamcut-app && npm run test -- --run src/renderer/src/lib/editor-utils.test.ts
```
