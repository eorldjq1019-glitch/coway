# PL-OW1 작업 완료 보고서 (REPORT_PL-OW1)

## 1. 개요 및 계약 정보
- **Intent**: 사장님 요청 2건 — 사이트 설정의 첫 화면 문구(윗줄·큰 제목·아랫줄) 및 신청 잠금 요일 설정 추가, 파트너스 첫 화면 및 신청 잠금 가드/안내 반영, 모바일 큰 제목 자간/줄간격 보정
- **Target App**: `customer-home` & `partners-recruiting`
- **Verify Command**: `cd partners-recruiting; npm run check; npm run harness; npm test; npm run build; cd ../customer-home; $env:HARNESS_SKIP_FACTS='1'; npm run harness`
- **Verify Result**: **Exit Code 0** (파트너스 하네스 11개 전건 PASS, 고객 하네스 63개 전건 PASS)

---

## 2. 작업 단계별 구현 내역

### 1) PL-OW1-1: 관리자 CMS 첫 화면 문구 및 신청 잠금 요일 저장 (customer-home)
- `server/partnerSchemas.ts`: `heroEyebrow`(0~40자), `heroHeadline`(0~40자, 줄바꿈 최대 2개), `heroStatLine`(0~80자), `applyLockedWeekdays`(0~6 요일 정수 배열, 최대 7개) 스키마 정의
- `server/partnerSettingsGuard.ts`: 헤드라인 줄바꿈 3개 이상 거부, 제어문자 검증, 요일 유효성 검증
- `server/db/partnerSettings.ts`: 4키 읽기 및 정렬/중복제거 후 JSON 문자열 저장, 미제공 키 보존 로직
- `client/src/components/admin/AdminPartnerHeroCopyCard.tsx`: 첫 화면 문구 편집 카드 (81줄)
- `client/src/components/admin/AdminPartnerApplyDaysCard.tsx`: 신청 잠금 요일 체크박스 카드 (69줄)
- `client/src/pages/AdminPartnerSiteSettings.tsx`: 기존 단일 저장 버튼 연동 및 상태 초기화 (176줄)
- `client/src/lib/adminHelp/screens/partners.ts`: 관리자 도움말 2줄 추가
- 단위/통합 테스트: `AdminPartnerOw1.test.tsx`, `partnerSettingsGuard.test.ts`, `partnerOps.m4.test.ts` 전건 통과
- Commit: `1ceec8f`, `e80d9d5`

### 2) PL-OW1-2: 파트너스 읽기 및 heroCopy 순수 함수 분리 (partners-recruiting)
- `server/routers.ts`: `public.config`에 `heroCopy`(`{ eyebrow, headline, statLine }` 또는 null)와 `applyLockedWeekdays`(`number[]`) 반환 추가 (178줄)
- `client/src/components/heroCopy.ts`: `resolveHeroCopy` (prop → config.heroCopy → slide → 하드코딩 기본값) 및 `splitHeadline` (줄바꿈 및 마지막 RainbowWord 분리) 순수 함수 작성 (90줄)
- 단위 테스트: `client/src/components/heroCopy.test.ts` 전건 통과
- Commit: `46ece4c`

### 3) PL-OW1-3: 모바일 큰 제목 글자 및 줄 간격 보정 (partners-recruiting)
- `HeroScrollSequence.tsx:169` & `HeroCollage.tsx:77`: `leading-[1.35] tracking-[-0.01em] sm:leading-[1.25] sm:tracking-tight` 적용
- `tokens.portrait.css:135-145`: `.rainbow-word` 좌우 패딩을 0으로 조정 (`padding: 0 0 .12em;`)
- 모바일 래퍼 폭 `max-w-[190px]` 유지
- 단위 테스트: `HeroCollage.test.tsx` 통과
- Commit: `dfe4556`

### 4) PL-OW1-4: 세컨드잡 신청 잠금 서버 가드 (partners-recruiting)
- `server/applyDayLock.ts`: `kstWeekday(now: Date): number` 및 `assertApplyDayOpen(now?: Date)` 구현 (29줄)
- `server/routers.ts`: `submitConsultation`의 레이트리밋 바로 다음 줄에 `await assertApplyDayOpen();` 한 줄 추가 (PRECONDITION_FAILED)
- 단위/통합 테스트: `server/applyDayLock.test.ts` (KST 자정 경계, 0회 consultation 생성 검증 등) 전건 통과
- Commit: `ddbdffd`

### 5) PL-OW1-5: 신청 화면 잠금 안내 배너 및 버튼 비활성화 (partners-recruiting)
- `client/src/pages/ApplyDayLockNotice.tsx`: `getKstWeekday` 및 잠금 배너 컴포넌트 분리 (63줄)
- `client/src/pages/Apply.tsx`: KST 요일 판정 기반 잠금 배너 표시 및 제출 버튼 `disabled` 처리 (171줄)
- 단위/통합 테스트: `Apply.dayLock.test.tsx`, `Apply.test.tsx` 전건 통과
- Commit: `88f2f56`

### 6) PL-OW1-6: 공개 쓰기 전수표 자동 갱신 (customer-home)
- `customer-home/docs/design/dual-store/public-writes.json`: `node scripts/ds/scan-public-writes.mjs --write` 실행하여 자동 동기화
- Commit: `700defe`

---

## 3. 모바일 큰 제목 클래스 및 `.rainbow-word` CSS 변경 전·후

### ① `partners-recruiting/client/src/components/HeroScrollSequence.tsx:169`
- **변경 전**:
```tsx
<h1 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-slate-900 leading-tight tracking-tight">
```
- **변경 후**:
```tsx
<h1 className="text-[28px] sm:text-4xl lg:text-5xl font-black text-slate-900 leading-[1.35] tracking-[-0.01em] sm:leading-[1.25] sm:tracking-tight">
```

### ② `partners-recruiting/client/src/components/HeroCollage.tsx:77`
- **변경 전**:
```tsx
<h1 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
```
- **변경 후**:
```tsx
<h1 className="text-3xl font-extrabold text-slate-900 leading-[1.35] tracking-[-0.01em] sm:leading-[1.25] sm:tracking-tight sm:text-4xl">
```

### ③ `partners-recruiting/client/src/tokens.portrait.css:135-145`
- **변경 전**:
```css
.rainbow-word {
  display: inline-block;
  background: var(--rainbow-grad);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
  padding: .02em .22em .12em;
}
```
- **변경 후**:
```css
.rainbow-word {
  display: inline-block;
  background: var(--rainbow-grad);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
  padding: 0 0 .12em;
}
```

---

## 4. `owns` 대조 및 200줄 규칙 준수

| 파일 경로 | 줄 수 | 상태 | 비고 |
|---|---|---|---|
| `customer-home/server/partnerSchemas.ts` | 105줄 | 수정 | 4키 스키마 추가 |
| `customer-home/server/partnerSettingsGuard.ts` | 19줄 | 수정 | 헤드라인/요일 가드 |
| `customer-home/server/db/partnerSettings.ts` | 174줄 | 수정 | 200줄 준수 |
| `customer-home/server/partnerSettingsGuard.test.ts` | 34줄 | 수정 | 가드 단위 테스트 |
| `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` | 176줄 | 수정 | 200줄 준수 |
| `customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx` | 81줄 | 신규 | 200줄 준수 |
| `customer-home/client/src/components/admin/AdminPartnerApplyDaysCard.tsx` | 69줄 | 신규 | 200줄 준수 |
| `customer-home/client/src/components/admin/AdminPartnerOw1.test.tsx` | 107줄 | 신규 | 200줄 준수 |
| `customer-home/client/src/lib/adminHelp/screens/partners.ts` | 83줄 | 수정 | 도움말 2줄 추가 |
| `partners-recruiting/server/routers.ts` | 178줄 | 수정 | 200줄 준수 |
| `partners-recruiting/server/applyDayLock.ts` | 29줄 | 신규 | 200줄 준수 |
| `partners-recruiting/server/applyDayLock.test.ts` | 117줄 | 신규 | 200줄 준수 |
| `partners-recruiting/client/src/components/heroCopy.ts` | 90줄 | 신규 | 200줄 준수 |
| `partners-recruiting/client/src/components/heroCopy.test.ts` | 72줄 | 신규 | 200줄 준수 |
| `partners-recruiting/client/src/components/HeroScrollSequence.tsx` | 198줄 | 수정 | 200줄 준수 |
| `partners-recruiting/client/src/components/HeroCollage.tsx` | 167줄 | 수정 | 200줄 준수 |
| `partners-recruiting/client/src/components/HeroCollage.test.tsx` | 77줄 | 수정 | 200줄 준수 |
| `partners-recruiting/client/src/tokens.portrait.css` | 162줄 | 수정 | 200줄 준수 |
| `partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx` | 63줄 | 신규 | 200줄 준수 |
| `partners-recruiting/client/src/pages/Apply.tsx` | 171줄 | 수정 | 200줄 준수 |
| `partners-recruiting/client/src/pages/Apply.test.tsx` | 142줄 | 수정 | 200줄 준수 |
| `partners-recruiting/client/src/pages/Apply.dayLock.test.tsx` | 118줄 | 신규 | 200줄 준수 |
| `customer-home/docs/design/dual-store/public-writes.json` | - | 갱신 | 스캔 스크립트로 재생성 |
| `_prod_batches/REPORT_PL-OW1.md` | - | 신규 | 본 완료 보고서 |

---

## 5. 최종 Verify 실행 결과 (끝 30줄 및 Exit Code)

- **명령**: `cd partners-recruiting; npm run check; npm run harness; npm test; npm run build; cd ../customer-home; $env:HARNESS_SKIP_FACTS='1'; npm run harness`
- **종료 코드**: `0`

```
[check-admin-contrast] 총 위반 26건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1019건)
[check-locale-script] 8개 로케일 파일, 총 13170개 키 검사 완료 (위반 0건)
ℹ️ [check-css-classes] 기존 위반 75개 줄었음(해결됨)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ✅ PASS : 컬렉션 분류(fs-classify)
  ✅ PASS : 단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)
  ✅ PASS : 트랜잭션 원장(tx-ledger)
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 QA 실주행 게이트 (check-admin-qa)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 고객 사이트 화면 품질 (check-public-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 파트너스 사이트 화면 품질 (check-partners-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 팀장·상담원 화면 품질 (check-role-ux)
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 265.54초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. 특이사항 및 범위 밖 발견 사항
- **처리하지 못한 항목**: 없음 (0건)
- **범위 밖이라 안 고친 발견 사항**: 없음
- **모든 신규/수정 파일 200줄 이하 엄격 준수**: 완료
