# M24: 관리 일정 미리보기 + 설치 가능 진단 완료 보고서

## 1. 수정 및 신규 파일 목록 (owns 대조)
- [NEW] `customer-home/client/src/lib/careSchedule.ts`: 약정 및 관리방식 기반 설치일(installLeadDays=5), 첫 케어, 등록비 완납, 약정 만료, 60개월 소유권 이전 일정 산출 및 월말 안전 보정 순수 함수 (112줄)
- [NEW] `customer-home/client/src/lib/careSchedule.test.ts`: 방문(4개월)/셀프(6개월) 주기, 월말(1월31일->2월28일) 보정, 3년 약정 시 60개월 소유권 이전 4/4 테스트 (67줄)
- [NEW] `customer-home/client/src/components/home/1an/CareTimeline.tsx`: 가로 스크롤 라이프사이클 마일스톤 타임라인 UI 및 care_timeline_view 트래킹 (112줄)
- [NEW] `customer-home/client/src/lib/installCheck.ts`: 카테고리별 설치 질문 표(installRules) 및 적합(ok)/조치필요(needs)/미응답(unknown) 판정 순수 함수 (144줄)
- [NEW] `customer-home/client/src/lib/installCheck.test.ts`: 규칙 표 적용, 사전 조치 경고, 미응답 unknown, 비데 규칙 등 4/4 테스트 (58줄)
- [NEW] `customer-home/client/src/components/home/1an/InstallCheck.tsx`: 카테고리별 대화형 질문 카드, 적합도 뱃지, 사전 필요 조건 안내 및 install_check 이벤트 (161줄)
- [MOD] `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx`: CareTimeline 및 InstallCheck 연동 및 토글 (161줄)
- [MOD] `customer-home/server/routers/consultations.ts`: planJson에 installCheck 저장 스키마 추가 (195줄)
- [MOD] `customer-home/server/consultations.quote.test.ts`: installCheck 저장 및 전달 검증 테스트 추가 (184줄)
- [MOD] `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx`: 리드 정보 그리드에 설치 환경 진단(installCheck) 결과 표시 (196줄)
- [MOD] `customer-home/client/src/locales/*.json` (8개 파일): `careTimeline.*`, `installCheck.*` 8개 국어 사전 동기화

## 2. 검증 결과 및 Exit Code
1. `node scripts/check-artifacts.mjs M24`:
   - ✅ PASS (all files, grep, and wired symbols verified, exit code 0)
2. `npm test -- client/src/lib/careSchedule.test.ts client/src/lib/installCheck.test.ts server/consultations.quote.test.ts`:
   - ✅ 3 passed, 11 tests passed (exit code 0)
3. `npm run check`:
   - ✅ tsc --noEmit 0 Errors (exit code 0)
4. `npm run harness`:
   - ✅ 16개 게이트 100% PASS (200줄 단일 책임 원칙 준수, esbuild 번들링, 보안, 라이프사이클 전건 통과, exit code 0)
5. `partners-recruiting`:
   - ✅ `npm run check; npm test; npm run build` 100% PASS (exit code 0)

## 3. 처리하지 못한 항목 (미완)
- 없음. 전 항목 요구사항 및 명세 완수.

## 4. 작업 중 발견 사항 (범위 밖)
- 없음.
