# INTEGRATE 2차 — C1 cherry-pick 실행 보고서

## 1. 실행 개요 및 절차
- **대상 커밋**: `5685eb3` (C1: 관리자 마케팅 수신 동의자 페이지, robots/noindex·HSTS·CSP·Sentry·크론 실패 500·프로젝트ID 폴백 제거·인덱스 사본 정리, 공유 플랜 i18n, 복원 리허설)
- **사전 상태 검증**:
  - 브랜치: `main`
  - HEAD: `b1020d4` (HOTFIX20-A 일치 확인)
  - `git stash push -m artifacts2 -- _prod_batches/ARTIFACTS.json` 실행 완료
- **체리픽 충돌 파일 범위**:
  - 충돌 파일이 `customer-home/client/src/locales/*.json` 8개 파일뿐임을 확인.
- **충돌 해결 방식**:
  - 충돌 마커 블록의 양쪽 키를 모두 유지 (순서: ours(`showroom.floorplan.*`) 다음 theirs(`admin.marketing.*`, `partnerPortal.*`, `sharedPlan.*`)).
  - 충돌 마커 제거, ours 마지막 키 뒤 쉼표 정합, theirs 마지막 키 닫는 정합.
  - 8개 파일 모두 `JSON.parse` 통과 확인.
- **체리픽 완료**:
  - `git add customer-home/client/src/locales/*.json`
  - `git -c core.editor=true cherry-pick --continue` 완료 (새 커밋 ID: `b815746`)
- **ARTIFACTS 동기화**:
  - `git stash pop` 실행 (충돌 없이 깨끗이 적용)
  - `git add _prod_batches/ARTIFACTS.json`
  - 커밋: `chore(integrate): ARTIFACTS 동기화` (`82255cc`)

---

## 2. 8개 로케일 파일 키 수 (전수 검증)

| 로케일 파일 | 언어 | 총 키 수 | JSON 유효성 |
|---|---|---|---|
| `customer-home/client/src/locales/en.json` | 영어 (en) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/id.json` | 인도네시아어 (id) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/ja.json` | 일본어 (ja) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/ko.json` | 한국어 (ko) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/ms.json` | 말레이어 (ms) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/th.json` | 태국어 (th) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/vi.json` | 베트남어 (vi) | 1,442 | PASS (Valid JSON) |
| `customer-home/client/src/locales/zh.json` | 중국어 (zh) | 1,442 | PASS (Valid JSON) |

---

## 3. `verify` 명령 실행 결과

### 실행 명령
```bash
cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -2 | grep -q "C1:" && node customer-home/scripts/check-i18n.mjs && cd customer-home && npm run harness
```

### Exit Code
`0` (ALL PASS)

### 출력 원문
```text
[check-i18n] 동적 키 제외        : 20건
[check-i18n] 코드→사전 누락     : 0건
[check-i18n] 언어별 미번역       : 0건
[check-i18n] 비-ko 한글 복사     : 0건
[check-i18n] 고객 TSX 한글 리터럴: 453건 / 기준: 455건
[check-i18n] 관리자 TSX 리터럴   : 2043건 / 기준: 2045건
✅ [check-i18n] 모든 다국어 검사 통과
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 146), client/src/components/home/ConsultDialog.tsx (182 -> 156), server/db/catalog.ts (183 -> 182), server/db/catalogTypes.ts (205 -> 145), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)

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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 44.66초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 최신 Git 로그 (`git log --oneline -8`)
```text
82255cc chore(integrate): ARTIFACTS 동기화
b815746 C1: 관리자 마케팅 수신 동의자 페이지, robots/noindex·HSTS·CSP·Sentry·크론 실패 500·프로젝트ID 폴백 제거·인덱스 사본 정리, 공유 플랜 i18n, 복원 리허설
b1020d4 HOTFIX20-A: 쇼룸 핀 번호 단일화·빈 공간 제거·푸터 터치 당김·실사 전환 애니메이션·담기 카드 위치
ae169c2 P1: 파트너스 동의 아코디언·마케팅/야간 동의, 허니팟·멱등, 가짜값 게이트 공용화, i18n 게이트, CMS 미입력 알림
2210599 HOTFIX19-A: 동의 블록 전체동의+아코디언, 야간 수신 동의, 관리자 마케팅 동의 필터·CSV
1038d8e HOTFIX16-E: 히어로 카드 이미지 중복 제거·6색 테마·사진 카드·원바디 라벨 정정
b6c6d47 HOTFIX16-D: 파트너스 헤더 브랜드 리디자인(코웨이 CI 로고·글래스 컨테이너·탭·CTA pill·파비콘)
78ee2b2 HOTFIX16-C: 히어로 카드 안전영역 배치·구간 재설계·SVG 지갑·skip-link
```
