# M21 배치 완료 보고서

## 1. 개요
- **배치명**: M21: 첫 진입 경험: 30초 진단 + 투어 모드 + 이어보기
- **커밋 해시**: `9bd0827`
- **완료 일시**: 2026-09-03T21:12:19+09:00

## 2. 작업 내역 및 수정 파일 목록 (owns 대조)
- `customer-home/client/src/lib/homeQuiz.ts`: 질문 5개(가족 수, 아이 유무, 반려동물, 주거 형태, 생활 고민 복수)에 기반한 맞춤 제품 및 주거 씬 추천 규칙 표(`DEFAULT_QUIZ_RULES`) 순수 함수 구현
- `customer-home/client/src/lib/homeQuiz.test.ts`: 규칙 표 적용, 복수 고민 합산, 기본 베스트셀러 추천 단위 테스트 3개 작성 및 100% 통과
- `customer-home/client/src/components/home/HomeQuiz.tsx`: 30초 맞춤 렌탈 진단 모달(진행바, 직접 고르기 건너뛰기, `quiz_start`/`quiz_complete`/`quiz_skip` 분석 이벤트 연동) 구현
- `customer-home/client/src/lib/resumeState.ts`: 마지막 주거·방·장바구니·진단 상태 localStorage 저장, 30일 유효기간 만료 자동 삭제, 손상 JSON 안전 방어 유틸 구현
- `customer-home/client/src/lib/resumeState.test.ts`: 정상 저장 복원, 30일 만료 폐기, 손상 JSON 무시 단위 테스트 3개 작성 및 100% 통과
- `customer-home/client/src/components/home/ResumeCard.tsx`: 재방문 시 상단 이어보기 카드("지난번 보던 [주거] [방] · [제품 N개]", 이어서 보기 및 새로 시작, `resume_shown`/`resume_click` 이벤트 연동) 구현
- `customer-home/client/src/components/home/1an/ShowroomTourMode.tsx`: 거실→주방→욕실→침실 4초 자동 전환, 배치 제품 오버레이, 일시정지/이전/다음, 스와이프 제스처, `prefers-reduced-motion` 자동 감지 및 비활성화, `tour_start`/`tour_room`/`tour_finish` 이벤트 연동 구현
- `customer-home/client/src/pages/Home.tsx`: `HomeQuiz`, `ResumeCard`, `ShowroomTourMode` 배선 (200줄 기준선 준수)
- `customer-home/client/src/hooks/useHomePlan.ts`: 상품 선택 변경 시 `resumeState` 자동 저장 연동
- `customer-home/client/src/components/admin/AdminCustomerSettingsTab.tsx`: 30초 진단 추천 규칙 표(`systemConfigs.quizRules`) CMS 관리 탭 구현
- `customer-home/client/src/locales/*.json`: 8개 국어 `quiz.*`, `tour.*`, `resume.*` 사전 키 추가

## 3. 검증 (Verify) 결과
- `node scripts/check-artifacts.mjs M21`: **PASS (exit code 0)**
- `npm test -- client/src/lib/homeQuiz.test.ts client/src/lib/resumeState.test.ts`: **PASS (6/6 tests, exit code 0)**
- `npm run check` (`tsc --noEmit`): **0 Errors (exit code 0)**
- `npm run harness` (customer-home 16개 게이트): **16/16 PASS (exit code 0)**
- `partners-recruiting` (`check && test && build`): **0 Errors / 15 test files (55 tests) PASS / build OK (exit code 0)**

## 4. 미완 항목
- 없음 (원문 명시 전 항목 완료)

## 5. 범위 밖이라 안 고친 사항
- 없음
