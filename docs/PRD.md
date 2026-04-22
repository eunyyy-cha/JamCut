# Band Rehearsal Highlight Editor PRD

# 1. Product Overview

## Product Name (working)

BandCut (가칭)

## Product Definition

긴 합주 영상을 로컬에서 분석하고, 자동으로 후보 연주 구간을 표시하며, 사용자가 빠르게 구간 선택 및 컷 편집을 할 수 있도록 도와주는 데스크톱 영상 편집 보조 도구.

## Product Goal

합주 영상 편집 시간을:

**현재: 1~2시간**
→
**목표: 10~20분**

으로 줄이는 것.

## Target User

Primary:

* 밴드 합주 영상 촬영하는 사람
* 개인 연주 기록 영상 편집하는 사람
* 공연 연습 영상 편집하는 사람

Secondary:

* 긴 영상에서 하이라이트만 뽑는 유튜버
* 음악 연습 기록 관리하는 사용자

---

# 2. Problem Statement

현재 합주 영상 편집 workflow:

1 영상 촬영 (2시간)
2 영상 전체 확인
3 의미 있는 합주 구간 찾기
4 컷 편집
5 export

문제점:

* 전체 영상 다시 보는 시간 낭비
* 의미 구간 찾기 반복 작업
* 수동 편집 피로도
* 같은 작업 반복

핵심 문제:

**긴 합주 영상에서 의미 있는 구간을 찾는 과정이 너무 비효율적이다**

---

# 3. Product Objectives

## Primary Objective

긴 합주 영상에서:

* 음악 구간을 빠르게 찾을 수 있게 하고
* 의미 있는 구간 선택을 쉽게 만들고
* 컷 편집 시간을 줄인다

## Success Metrics

MVP 기준:

* 편집 시간 50% 감소
* 사용자 영상 탐색 시간 감소
* segment 생성 속도 향상

Future metrics:

* 자동 탐지 정확도
* user correction ratio
* candidate acceptance rate

---

# 4. Product Scope

## MVP Scope

핵심 개념:

**수동 편집을 빠르게 만드는 도구 + 자동 후보 추천**

NOT:

완전 자동 편집 AI

---

# 5. User Workflow

## Primary Flow

### Step 1

사용자가 영상 열기

### Step 2

앱이 자동 처리:

* waveform 생성
* segment 분석

### Step 3

UI 표시:

* video player
* timeline
* waveform
* candidate segments

### Step 4

사용자 작업:

* segment 확인
* 수정
* 추가

### Step 5

export:

* 선택 구간 trim
* final video 생성

not:

* 선택 구간들 concat. 각 선택 구간은 독립된 세그먼트

---

# 6. Technical Architecture

## High Level Architecture

Desktop Application:

Electron 기반

UI:
React

Media processing:
FFmpeg

Analysis:
Python module (initial)

Storage:
Local project files

## Architecture Overview

```
Electron App
 ├ UI (React)
 │   ├ Video Player
 │   ├ Timeline
 │   ├ Segment Panel
 │
 ├ Backend
 │   ├ ffmpeg processing
 │   ├ waveform extractor
 │   ├ segment analysis
 │
 └ Project Storage
     ├ waveform data
     ├ project JSON
```

---

# 7. Core Concepts

## Project

Project = one video editing session.

Contains:

* original video path
* waveform data
* segments
* analysis results

## Segment

Segment = video time range.

Properties:

* start
* end
* type
* score
* source

Example:

```
{
  id: "seg_12",
  start: 752.3,
  end: 1043.8,
  type: "music_candidate",
  score: 0.74,
  source: "auto"
}
```

## Segment Types (MVP)

non_music

music_candidate

selected

---

# 8. Functional Requirements

# MUST Features

## 8.1 File Import

User must be able to:

* open local video
* read duration
* load metadata

Supported formats MVP:

mp4
mov


---

## 8.2 Video Player

User must be able to:

* play
* pause
* seek
* jump to segment
* see current time

Optional MVP:

frame step

---

## 8.3 Timeline UI

Must support:

* duration bar
* playhead
* click seek
* zoom (optional)

Purpose:

Fast navigation of long video.

---

## 8.4 Waveform Display

System must:

* extract audio waveform
* display under timeline

Purpose:

Identify music visually.

---

## 8.5 Manual Segment Creation

User must:

* set start point
* set end point
* create segment

Controls:

Keyboard:

I → start

O → end

Enter → confirm

---

## 8.6 Segment List

System must:

Display:

* start
* end
* duration

User must:

* delete
* jump
* edit

---

## 8.7 Export

User must:

Export:

* selected segments

System must:

Trim original video.

Output MP4.

---

# SHOULD Features

## 8.8 Automatic Music Candidate Detection

System should:

Detect music vs non music.

Mark timeline.

Initial approach:

Energy threshold

Silence detection

Duration threshold

---

## 8.9 Segment Resize

User should:

Drag edges.

Adjust start/end.

---

## 8.10 Thumbnail Timeline

System should:

Generate frame thumbnails.

Display along timeline.

Purpose:

Visual navigation.

---

## 8.11 Project Save

System should:

Auto save.

Store:

segments

analysis

---

## 8.12 Keyboard Shortcuts

Suggested:

Space → play

I → in

O → out

Delete → remove

Arrow keys → seek

---

# LATER Features

Not MVP.

## AI Editing

Full take detection.

Best take ranking.

---

## Audio Intelligence

Speech detection.

Band stop detection.

Repeat pattern detection.

---

## Music Clustering

Detect same songs.

Group takes.

---

## ML Improvements

Training dataset.

User feedback model.

---

## Export Enhancements

YouTube upload.

Chapters.

Titles.

---

## Advanced Features

Multi camera.

External audio sync.

Collaboration.

---

# 9. Non Functional Requirements

## Performance

Must:

Handle 2 hour video.

Playback smooth.


## Storage

Project files local.

## Reliability

Project auto save.

Crash recovery.

---

# 10. UX Principles

## Principle 1

Minimize clicks.

## Principle 2

Keyboard first editing.

## Principle 3

Fast navigation > fancy UI.

## Principle 4

Automation assists, does not decide.

---

# 11. Risks

## Technical Risks

Audio classification accuracy.

Timeline rendering performance.

Large file handling.

## Product Risks

Overengineering AI too early.

Too complex UI.

Trying to compete with full NLE.

Mitigation:

Focus on speed editing.

---

# 12. MVP Definition of Done

MVP complete when user can:

1 open video
2 see timeline
3 see waveform
4 create segments
5 export highlight video

If these work smoothly → MVP done.

---

# 13. Future Vision

Long term vision:

AI rehearsal assistant:

Detect best takes.

Suggest edits.

Auto generate highlights.

Track rehearsal progress.

Song detection.

Performance scoring.

---

# Final MVP Definition (One sentence)

**로컬 합주 영상을 빠르게 탐색하고 의미 있는 구간을 선택하여 하이라이트 영상을 만들 수 있는 데스크톱 타임라인 편집 도구**
