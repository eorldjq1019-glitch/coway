---
intent: 쇼룸 도면 화면(375px)에서 안내 문구와 도면 사이에 화면 1/3 크기의 빈 공간이 남는 레이아웃 정정 — 사장님이 보면 바로 걸리는 부분
risk: low
owns:
  - customer-home/client/src/components/home/1an/ShowroomFloorplanView.css
  - customer-home/client/src/components/home/1an/ShowroomFloorplanView.tsx
  - customer-home/client/src/components/home/1an/ShowroomFloorplanView.test.tsx
  - _prod_batches/HOTFIX10/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX10 && npx vitest run client/src/components/home/1an/ShowroomFloorplanView.test.tsx && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX10 — 도면 화면 상단 빈 공간 제거 (2026-09-07)

## 사실(클로드 확인)
`ShowroomFloorplanView.css:1-15` 컨테이너가 `height: 100dvh` + `justify-content: center`라서 내용(도면 스테이지 ≤60vh + 범례 + 요약 카드)이 세로 가운데 정렬되고, 상단 안내 pill(`:115-121`)과 스테이지 사이에 375×812 기준 약 350px 빈 공간이 생긴다. HOTFIX9-B 스크린샷 3장 모두 동일.

## 할 일
1. 컨테이너를 `justify-content: flex-start`로 바꾸고, 안내 pill 아래로 `gap: 12px` 흐름 배치(절대 위치면 흐름 배치로 전환). 스테이지 `max-height`는 `52vh`, 범례·요약 카드가 그 아래에 이어지고 남는 공간은 **하단**에만 남긴다. 내용이 뷰포트를 넘으면 컨테이너 세로 스크롤 허용(`overflow-y: auto`).
2. 데스크톱(≥768px)은 기존처럼 가운데 정렬 유지(미디어 쿼리).
3. 테스트: 기존 7케이스 유지 + 컨테이너 클래스에 `is-top-aligned`(또는 계산 스타일) 단언 1건.
4. 375×812 스크린샷 3장(원룸·투룸·84A) — 안내 pill 바로 아래에 도면이 붙어 있고 상단 빈 공간이 없어야 한다. 클로드가 판정.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 커밋 제목 `HOTFIX10: 도면 화면 상단 빈 공간 제거 (상단 정렬)`. REPORT는 명령 출력 원문 + 스크린샷 경로.
