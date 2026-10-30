# REPORT: PL-BR2C — BR2A 후속(시험 기대값·동일성 게이트)

## 1. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/client/src/components/landing/lp1.shell.test.tsx` (owns 포함)
- `customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs` (owns 포함)
- `customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs` (owns 포함)
- `_prod_batches/REPORT_PL-BR2C.md` (owns 포함)

## 2. 변경 내용
- `lp1.shell.test.tsx:183-195`: 시험 명칭을 "App 렌더 시 / 와 /privacy 모두 옛 SiteHeader·ConsultBar 가 없다(처리방침은 장팀장렌탈 화면)" 로 변경하고, `/privacy` 렌더 시 `.site-header-nav` 및 `[aria-label='상담 신청 빠른 실행']` 단언을 `.toBeNull()` 로 변경.
- `shared-copy-parity.gate.mjs`: `PAIRS` 배열 끝에 `"landingTextFields.json"` 추가.
- `shared-copy-parity.gate.test.mjs:31`: 게이트 정의 쌍 테스트 케이스에 `"landingTextFields.json"` 기대값 추가 및 총 6개 검증으로 수정.

## 3. verify 실행 결과

### (1) partners-recruiting
명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`
종료 코드: `exit 0`
끝 20줄:
```text
  server-dist\index.js  102.3kb

Done in 17ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

### (2) customer-home
명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
종료 코드: `exit 0`
끝 20줄:
```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 229.56초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 처리하지 못한 항목
- 없음 (100% 완료)

## 5. 범위 밖이라 안 고친 발견 사항
- `partners-recruiting` 빌드 시 생성된 `shared/productImageManifest.json` 변경사항은 `owns` 범위 밖이므로 `git checkout`으로 원복함.
