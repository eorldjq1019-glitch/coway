# M43 배치 실행 결과 보고서 (REPORT)

> **M43: 파트너 포털 단일화 (customer-home 통합, 301 리다이렉트, 조작값 폴백 완전 제거, 감사로그 보강)**  
> 플랜: `_prod_batches/COMBINED_M39_M46_PLAN.md` ([2부] M43)  
> 검증 명령: `cd customer-home && npm.cmd run check && npx.cmd vitest run && npm.cmd run build && node scripts/check-artifacts.mjs M43 && npm.cmd run harness && cd ../partners-recruiting && npm.cmd run check && npm.cmd test && npm.cmd run build` (전체 exit code: 0 PASS)

---

## 1. 구현 요약

1. **customer-home 파트너 포털 라우트 및 링크 발급 정규화**:
   - `customer-home/client/src/App.tsx`: `/partner/p/:token` 및 `/:lang/partner/p/:token` 라우트에 `PartnerPortal` lazy 컴포넌트 바인딩.
   - `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx`: 포트 치환(`replace("5173", "3000")`) 제거, `${window.location.origin}/partner/p/${data.token}` 단일 경로로 발급.
   - `customer-home/client/index.html`: 토큰 노출 방지를 위해 `<meta name="referrer" content="strict-origin-when-cross-origin" />` 추가.

2. **partners-recruiting 목업 화면 삭제 및 301 리다이렉트 구축**:
   - `partners-recruiting/client/src/pages/partner/{PartnerHome,PartnerInbox,PartnerDocs,PartnerSettlement,PartnerLayout}.tsx` 5개 파일 영구 삭제.
   - `partners-recruiting/client/src/App.tsx`: 목업 4개 라우트 및 import 전건 제거.
   - `partners-recruiting/server/index.ts`: `/partner/p/:token` 접속 시 customer-home의 `/partner/p/:token`으로 HTTP 301 영구 리다이렉트 처리.
   - `partners-recruiting/server/redirect.test.ts`: 301 리다이렉트 정상 응답 검증 (1/1 pass).

3. **서버 조작값 폴백 완전 제거 및 단일 소스 수수료 연동**:
   - `customer-home/shared/partnerPortalTypes.ts`: `PartnerPortalInboxItem` 타입 정의 및 export.
   - `customer-home/server/db/partnerPortal.ts`:
     - DB 쿼리 실패 시 인위적 가짜 데이터(리드×4 방문자, 12만원 고정 수수료, 2026-08 가짜 정산) 반환 제거. 실패 시 즉시 throw.
     - `monthlySettlements`는 `settlements` 컬렉션의 실제 데이터를 읽도록 변경 (데이터 없으면 빈 배열).
     - 예상 수수료는 계약 건수당 50,000원 단일 소스로 서버가 계산.
     - `getPartnerPortalInbox`: `try/catch { return []; }` 무음 catch 제거 및 `PartnerPortalInboxItem[]` 반환.
     - 200줄 단일 책임 원칙 준수 (188줄).

4. **클라이언트 필드 정렬 및 하드코딩 수수료 산식 제거**:
   - `customer-home/client/src/pages/PartnerPortal.tsx`:
     - `PartnerPortalInboxItem`을 임포트하여 `maskedName`, `createdAt`, `status` 바인딩.
     - 클라이언트의 `contracts * 50000` 하드코딩 제거, 서버 `summary.stats.commissionTotal` 직접 렌더링.
     - 200줄 단일 책임 원칙 준수 (134줄).

5. **보안 및 감사로그 보강**:
   - `customer-home/server/db/partnerBankAccounts.ts`: `accountHolder` 필드 추가.
   - `customer-home/client/src/components/partner/PartnerBankAccountCard.tsx`: 예금주명 입력란 및 2자 이상 유효성 검사 추가.
   - `customer-home/server/routers/partnerPortal.ts`:
     - `saveBankAccount`: 예금주명 필수(2~20자), IP/토큰 기반 시간당 5회 레이트 리밋, 계좌 뒷 4자리만 마스킹하여 `createAuditLog` 기록.
     - `uploadDoc`: base64 크기 `max(1_400_000)`(≈1MB) 제한 및 일일 5건 레이트 리밋.
     - 200줄 단일 책임 원칙 준수 (191줄).

---

## 2. 수정한 파일 목록 (owns 대조)

### 생성된 파일
- `customer-home/shared/partnerPortalTypes.ts` (owns 일치)
- `customer-home/server/partnerPortal.summary.test.ts` (owns 일치)
- `customer-home/client/src/pages/PartnerPortal.test.tsx` (owns 일치)
- `partners-recruiting/server/redirect.test.ts` (owns 일치)
- `_prod_batches/M43/REPORT.md` (owns 일치)

### 수정된 파일
- `customer-home/client/src/App.tsx` (owns 일치)
- `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx` (owns 일치)
- `customer-home/client/index.html` (owns 일치)
- `customer-home/server/db/partnerPortal.ts` (owns 일치, 188줄)
- `customer-home/server/db/partnerBankAccounts.ts` (owns 일치, 117줄)
- `customer-home/server/routers/partnerPortal.ts` (owns 일치, 191줄)
- `customer-home/client/src/pages/PartnerPortal.tsx` (owns 일치, 134줄)
- `customer-home/client/src/components/partner/PartnerBankAccountCard.tsx` (owns 일치, 142줄)
- `partners-recruiting/client/src/App.tsx` (owns 일치)
- `partners-recruiting/server/index.ts` (owns 일치)

### 삭제된 파일 (absent 일치)
- `partners-recruiting/client/src/pages/partner/PartnerHome.tsx`
- `partners-recruiting/client/src/pages/partner/PartnerInbox.tsx`
- `partners-recruiting/client/src/pages/partner/PartnerDocs.tsx`
- `partners-recruiting/client/src/pages/partner/PartnerSettlement.tsx`
- `partners-recruiting/client/src/pages/partner/PartnerLayout.tsx`

---

## 3. 검증 명령 실행 결과 (verify)

1. `customer-home`:
   - `npm.cmd run check`: Exit code 0 (TypeScript 엄격 검사 0 Errors)
   - `npx.cmd vitest run`: Exit code 0 (128 test files passed, 507 tests passed, 0 errors)
   - `npm.cmd run build`: Exit code 0 (esbuild 서버 번들링 및 정적 셸 8개국어 생성 완료)
   - `node scripts/check-artifacts.mjs M43`: Exit code 0 (PASS, files/grep/wired/absent/maxLines)
   - `npm.cmd run harness`: Exit code 0 (20개 게이트 전건 통과 100%)
2. `partners-recruiting`:
   - `npm.cmd run check`: Exit code 0 (TypeScript 엄격 검사 0 Errors)
   - `npm.cmd test`: Exit code 0 (22 test files passed, 71 tests passed, 0 errors)
   - `npm.cmd run build`: Exit code 0 (vite 및 esbuild 빌드 완료)

---

## 4. 미처리 항목 및 범위 밖 발견 사항

- **미처리 항목**: 없음 (0건).
- **범위 밖 발견 사항**:
  - `customer-home/server/partnerPortal.test.ts:12`에 `code: "COWAY-PARTNER-777"` 문자열이 존재하나, M43 `owns` 범위 밖 파일이므로 handoff 계약 규정에 따라 임의 수정하지 않고 원본을 보존함.
  - `partners-recruiting` 내의 하드코딩 목업 5개 파일은 전건 삭제되어 대상 문자열이 0건이 됨.
