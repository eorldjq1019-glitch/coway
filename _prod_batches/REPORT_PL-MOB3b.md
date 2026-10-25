# REPORT: PL-MOB3b — 약관 관리 편집칸 먼저(미리보기 기본값 되돌림)

## 1. 개요 및 요약
- **목적**: PL-MOB3 ③(약관 관리를 미리보기로 열기)로 인해 깨끗한 폴더 QA 레인에서 시나리오 `legal.update`가 `textarea`를 기다리다 타임아웃된 회귀를 해결하기 위해 `AdminLegalDocs.tsx`의 `previewMode` 기본값을 `false`로 원복.
- **수정 줄**:
  - `customer-home/client/src/pages/AdminLegalDocs.tsx:23`: `const [previewMode, setPreviewMode] = useState(false);`
  - `customer-home/client/src/components/admin/mob3.layout.test.tsx:33-38`: `(c)` 테스트 이름 및 단언을 `useState(false)` 단언으로 교체.
  - `customer-home/client/src/lib/adminHelp/screens/operations.ts:112`: `/legal`의 `sourceHash`를 `"554f086c7cbe"`로 갱신.
- **새 해시**: `554f086c7cbe`

## 2. owns 파일 대조
- [x] `customer-home/client/src/pages/AdminLegalDocs.tsx`
- [x] `customer-home/client/src/lib/adminHelp/screens/operations.ts`
- [x] `customer-home/client/src/components/admin/mob3.layout.test.tsx`
- [x] `_prod_batches/REPORT_PL-MOB3b.md`

## 3. verify 실행 결과 (끝 30줄)
```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 185.18초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- Exit Code: 0
