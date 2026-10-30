---
intent: PL-LP8B — 관리자 조사(10-30)에서 나온 새 홈 문의 시트의 관리자 연결 구멍 2개. ① 관리자 "신청 잠금 요일"은 서버가 새 홈 문의 시트도 막지만, 시트에는 안내·버튼 잠금이 없어 다 쓰고 제출한 뒤에야 오류가 뜬다(관리자 안내문 "신청 화면에 안내가 뜨고 접수 버튼이 잠깁니다"와 다름). ② 운영 분석의 "신청 시작"(form_started)이 /apply 에서만 기록돼, 새 홈 시트로 들어온 사람은 시작 0·접수 1 로 잡혀 전환율이 왜곡된다.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/InquirySheet.tsx
  - partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx
  - _prod_batches/REPORT_PL-LP8B.md
owns_source: 클로드 확인(서브 조사). 잠금 요일: 관리자 저장 applyLockedWeekdays → partners server/routers.ts public.config 반환 applyLockedWeekdays, 서버 차단 routers.ts:84 assertApplyDayOpen(새 홈 시트 제출도 막힘). /apply 화면의 안내·잠금 본보기 client/src/pages/Apply.tsx:49(잠금 판정)·:155(안내·버튼 비활성) — 읽기만. 신청 시작 기록 본보기 Apply.tsx:131(form_started 를 언제·무엇으로 보내는지 — track 뮤테이션/trackEvent 를 그대로 따라 한다). 시트 InquirySheet.tsx(160줄) — 200줄 넘기지 마라(넘으면 판정 함수를 Apply 쪽에서 쓰는 기존 함수 import 로 줄인다).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP8B — 새 홈 문의 시트: 잠금 요일 안내·신청 시작 기록

이 레인에서 실행. owns 밖 수정 금지(Apply.tsx 등 본보기는 읽기만), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 커밋 `fix(coway): PL-LP8B 문의 시트 잠금 요일 안내·신청 시작 기록` + REPORT.

## 할 일
1. 시험 먼저 — 새 `lp8b.sheetLock.test.tsx`(lp2.inquiry.test 의 목 방식): (a) config.applyLockedWeekdays 에 오늘 요일(KST 기준 — Apply.tsx 와 같은 판정 함수)이 들어 있으면 시트에 /apply 와 같은 잠금 안내 문구가 보이고 제출 버튼이 disabled, 제출해도 mutate 0회 (b) 잠금이 아니면 버튼 활성 (c) 시트에서 첫 입력(이름 칸 change) 시 Apply.tsx:131 과 같은 방식의 form_started 기록이 1회, 같은 시트에서 다시 입력해도 1회만, 경로 표시는 "landing_sheet"(Apply 가 path 를 넘기면 path 자리에). 실패 확인.
2. InquirySheet.tsx 에 위 동작 추가. 잠금 판정·안내 문구는 Apply.tsx 가 쓰는 함수·문구를 import 해 재사용(문자열 복붙 금지 — 같은 함수가 없으면 REPORT 에 적고 Apply 와 같은 계산을 시트 안에서).
3. 단일 vitest(lp8b·lp2.inquiry·lpw.wiring·Apply.dayLock) → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 바꾼 줄, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 서버·Apply.tsx·관리자 수정, 다른 랜딩 파일 수정, 기존 시험 수정.
- 해도 된다: InquirySheet 한 파일 + 새 시험.
