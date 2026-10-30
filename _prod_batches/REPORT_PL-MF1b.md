# REPORT — PL-MF1b: Meta 유입 칩 페이지 연결 및 도움말 해시 갱신

## 1. 개요 및 변경 내역
- **배경**: PL-MF1에서 Meta 유입 칩, 필터, 집계 로직이 구현되었으나 `AdminPartnerLeads.tsx`에서 칩 컴포넌트로 관련 props(`sourceFilter`, `onSourceFilterChange`, `metaCount`)를 전달하지 않아 칩이 동작하지 않는 문제를 해결.
- **도움말 정합성**: `AdminPartnerLeads.tsx`가 변경됨에 따라 관리자 도움말(`client/src/lib/adminHelp/screens/partners.ts`)의 `/partner-leads` 해시를 갱신하고 설명 문구를 추가.

## 2. 수정한 파일 목록 (`owns` 대조)
- `customer-home/client/src/pages/AdminPartnerLeads.tsx` (198줄 유지)
- `customer-home/client/src/lib/adminHelp/screens/partners.ts`
- `_prod_batches/REPORT_PL-MF1b.md`

## 3. 코드 변경 내역 (Diff 요약)
### `AdminPartnerLeads.tsx`
```tsx
-        isFiltered={filters.isFiltered}
+        isFiltered={filters.isFiltered} sourceFilter={filters.sourceFilter} onSourceFilterChange={filters.setSourceFilter} metaCount={filters.counts.meta ?? 0}
```

### `partners.ts` (/partner-leads)
- 새 해시: `91e9474a1a7c` (기존 `d97a75d1d100`)
- `reviewedAt`: `2026-10-30`
- 작업 설명 추가:
  `{ text: "유입 칩에서 'Meta 광고'를 고르면 Meta 광고로 들어온 지원자만 보이고, 'Meta 유입 N명'은 지금 불러온 목록 기준 건수입니다." },`

## 4. 검증 결과
### `node scripts/check-admin-help.mjs`
```
✅ [check-admin-help] PASS: 관리자 도움말 원장·낡음 (check-admin-help)
Exit code: 0
```

### `npm run harness` (HARNESS_SKIP_FACTS=1) 실행 결과 (끝 20줄)
```
  ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)

📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 266.92초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit code: 0
```
