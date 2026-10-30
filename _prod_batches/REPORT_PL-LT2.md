# REPORT_PL-LT2

## 작업 요약
- 계약: `PL-LT2` 관리자 홈 화면 문구 편집·저장 병합·안 쓰는 칸 표시
- §1: `partners-recruiting/shared/landingTexts.ts:1` ESM JSON import 속성(`with { type: "json" }`) 정합성 확보.
- §2: `customer-home/shared/landingTextFields.json` 복사본 생성, `customer-home/server/db/landingTexts.ts` 구현(트랜잭션 기반 읽기/병합/삭제 및 19개 필드 유효성 검사, 200줄 이하) 및 `tx-ledger.json` 등록, 라우터 `partnerAdmin.ts` 프로시저 2개(`landingTexts`, `updateLandingTexts`) 연동 및 `landingTexts.test.ts` 6건 전건 통과.
- §3: `AdminPartnerHub.tsx` 탭 명칭 "세컨드잡 홈 화면" → "홈 화면 문구" 변경, 관련 테스트 및 UX 타깃 갱신, 관리자 도움말 문구 및 sha256 해시 갱신(`5e3f96074322`), `AdminLandingTextsEditor.tsx` 구현(카테고리별 아코디언, 변경사항 하이라이트, 저장/되돌리기, minFontGuard 11px 준수, `--admin-on-accent` 준수) 및 `lt2.landingTextsEditor.test.tsx` 5건 전건 통과, `AdminPartnerFrontend.tsx`에 에디터 배치 및 기존 hero/career `<details>`("예전 홈 자료(지금 홈에 표시되지 않음)") 감싸기.
- §4: `AdminPartnerSiteSettings.tsx` 미사용 필드 3개(수익 수치, 본인 렌탈, 메시지 제공자)에 `(현재 홈에 표시되지 않음)` 뱃지 표시(200줄 이하 유지).
- §5: 양쪽 프로젝트 검증(partners-recruiting check/harness/test/build 100% PASS, customer-home harness 63/63 PASS).

## 수정 및 신규 파일 목록 (owns 대조)
모든 변경 파일은 PLAN.md의 `owns` 목록 16개와 100% 일치합니다.
1. `partners-recruiting/shared/landingTexts.ts` (수정)
2. `customer-home/shared/landingTextFields.json` (신규)
3. `customer-home/server/db/landingTexts.ts` (신규, 100줄)
4. `customer-home/server/db/landingTexts.test.ts` (신규, 114줄)
5. `customer-home/server/routers/partnerAdmin.ts` (수정, 198줄)
6. `customer-home/server/repo/tx-ledger.json` (수정)
7. `customer-home/client/src/pages/AdminPartnerFrontend.tsx` (수정, 74줄)
8. `customer-home/client/src/components/admin/AdminLandingTextsEditor.tsx` (신규, 166줄)
9. `customer-home/client/src/components/admin/lt2.landingTextsEditor.test.tsx` (신규, 102줄)
10. `customer-home/client/src/pages/AdminPartnerHub.tsx` (수정, 113줄)
11. `customer-home/client/src/pages/AdminPartnerHub.test.tsx` (수정, 75줄)
12. `customer-home/client/src/pages/AdminPartnerHub.rp4.test.tsx` (수정, 83줄)
13. `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` (수정, 187줄)
14. `customer-home/client/src/lib/adminHelp/screens/partners.ts` (수정)
15. `customer-home/scripts/admin-qa/uxTabTargets.mjs` (수정)
16. `_prod_batches/REPORT_PL-LT2.md` (신규)

모든 코드 파일은 200줄 이하 원칙을 엄격하게 준수합니다.

## 검증 결과 (Verify Execution)
### 1. partners-recruiting
- `npm run check`: exit 0 (TypeScript check 0 errors)
- `npm run harness`: exit 0 (11/11 gates PASS)
- `npm test`: exit 0 (8 test files passed)
- `npm run build`: exit 0 (Vite production build 0 errors)

### 2. customer-home
- `HARNESS_SKIP_FACTS=1 npm run harness`: exit 0
```
[harness] TOTAL: 63 gates, 63 passed, 0 failed, 0 warn, 0 skipped
[harness] RESULT: PASS (exit 0)
```
- 개별 단위 테스트:
  - `landingTexts.test.ts`: 6/6 passed
  - `lt2.landingTextsEditor.test.tsx`: 5/5 passed
  - `AdminPartnerHub.test.tsx` / `AdminPartnerHub.rp4.test.tsx`: passed
- 무결성 검증:
  - `tx-ledger-check.mjs`: PASS
  - `check-admin-help.mjs`: PASS
  - `check-i18n.mjs`: PASS (adminTsxKoreanLiterals = 2073 / 기준선 2073)
  - `ds/shared-copy-parity`: PASS
  - `git diff` 인코딩 검사: 깨진 문자 `??` 0건 확인 완료.

## 처리하지 못한 항목
- 없음 (계획된 모든 작업 100% 완수).
