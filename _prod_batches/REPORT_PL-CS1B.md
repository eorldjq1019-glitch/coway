# REPORT: PL-CS1B — 고객 사이트 공식대리점 남은 노출·재발 방지

## 1. 개요 및 변경 파일 (owns 대조)
- `customer-home/scripts/build-i18n-shells.mjs`
  - 126행: `promoDesc` 끝 문구 `— 코웨이 공식대리점 상담 신청` -> `— 장팀장렌탈 상담 신청`
- `customer-home/scripts/build-i18n-shells.test.mjs`
  - 187행: 옛 제목 기대 단언 `|| rootHtml.includes("<title>코웨이 공식대리점 온라인 쇼룸")` -> `|| rootHtml.includes("<title>장팀장렌탈 온라인 쇼룸")` (단언 개수 유지)
- `customer-home/scripts/build-og-image.mjs`
  - 131행: SVG 텍스트 `<text x="72" y="144" class="title">코웨이 공식대리점</text>` -> `<text x="72" y="144" class="title">장팀장렌탈</text>`
- `customer-home/client/public/og/og-home.jpg`
  - `node customer-home/scripts/build-og-image.mjs` 실행으로 재생성
  - 해상도: 1200x630, 포맷: jpeg, 크기: 29,047 Bytes (28.37 KB, 200KB 이하 준수)
- `customer-home/scripts/check-store-forbidden-words.mjs`
  - 9행: `FORBIDDEN_REGEX = /(파트너스|공식[\s　]*파트너|공식[\s　]*대리점)/g;` (공식대리점 정규식 추가)
- `customer-home/scripts/check-store-forbidden-words.test.mjs`
  - 86-98행: `'코웨이 공식대리점'은 FAIL`로 단언 반전
  - 100-117행: `공식대리점 공백 변형(공식 대리점·전각 공백)도 FAIL` 테스트 1건 추가
- `_prod_batches/REPORT_PL-CS1B.md`
  - 본 결과 리포트

## 2. 3번 게이트 결과 (`node scripts/check-store-forbidden-words.mjs`)
- 실행 명령: `node customer-home/scripts/check-store-forbidden-words.mjs`
- 결과:
  ```
  ❌ [check-store-forbidden-words] FAIL: 금지어 2건 발견:
    - client/public/llms.txt:1: 공식대리점
    - client/public/llms.txt:13: 공식대리점
  ```
- 발견 사항: `client/public/llms.txt` 1행 및 13행에 "공식대리점" 문구 존재. `client/public/llms.txt`는 본 계약 `owns` 범위 밖이므로 손대지 않고 보고합니다. (클로드 처리 대상)

## 3. verify 실제 실행 결과 (exit 0)
- 실행 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- 종료 코드: exit 0
- 끝 20줄 출력:
```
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 267.69초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 범위 밖이라 안 고친 발견 사항
- `customer-home/client/public/llms.txt` 내 `공식대리점` 2건 (1행: `# 코웨이 공식대리점 온라인 쇼룸 & AI 에이전트 접수 규격`, 13행: `코웨이 공식대리점의 렌탈 제품...`)
