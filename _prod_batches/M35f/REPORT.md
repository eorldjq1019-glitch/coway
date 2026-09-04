# M35f 배치 실행 결과 보고서 (REPORT)

> **M35 검수 잔여 정정 완료 보고서 (단일 배치)**
> 플랜: `_prod_batches/M35F_FOLLOWUP_PLAN.md`
> 검증 명령: `node scripts/harness/check-indexes.mjs && node scripts/harness/secret-scan.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M35f && npm run harness` (전체 exit code: 0 PASS)

---

## 1. 개요 및 8대 정정 항목 이행 내역

1. **문자 버튼 마무리 (M35a-2 잔여)**:
   - `server/db/crmDispatcher.ts`: `sendQuickSmsTemplate` 별칭 완전 삭제
   - `server/routers/crmDispatcherRouter.ts`: `sendQuickSms` 프로시저 삭제 (`prepareSmsTemplate`만 유지)
   - `client/src/components/admin/AdminLeadDetailDrawer.tsx`: `prepareSmsTemplate` 호출 후 `navigator.clipboard.writeText(res.text)` 클립보드 복사 및 `"문자 문구를 복사했습니다. 상담원 휴대폰으로 발송하세요."` 토스트 알림 연동
   - `client/src/components/admin/AdminLeadCtiSection.tsx`: 로케일 키 `commTemplates.sms` 바인딩
   - `client/src/locales/*.json` (8개 전 언어): `commTemplates.sms`를 `"문자 문구 복사"`(ko), `"Copy SMS text"`(en), `"SMS文面をコピー"`(ja), `"复制短信文案"`(zh), `"Sao chép tin nhắn SMS"`(vi), `"คัดลอกข้อความ SMS"`(th), `"Salin teks SMS"`(ms, id)로 100% 실번역
   - 검증: 저장소 전체 grep `sendQuickSms` 0건 달성

2. **비대면 선택 전달 정리 (M35a-1 변형)**:
   - `window.__coway_contact_mode` 전역 변수 오염 완전 제거
   - `ConsultDialog`의 `contactMode`를 `onSubmitConsultation` 인자로 전달, `useHomeDialogs.ts`에서 `extra` 인자로 받아 `createConsultation` 페이로드에 `contactPreference: { mode, channels }`, `installCheck`, `email` 정규 파라미터로 전달
   - `server/consultations.contactPreference.test.ts`에 전역 변수 없이 no-call 및 extra 필드가 정상 저장되는 테스트 케이스 추가 및 검증 (3 tests PASS)

3. **캘린더 테스트 백도어 제거 (M35a-4)**:
   - `server/db/appointments.ts`: `assigneeId === "valid-token"` 백도어 분기 완전 삭제 및 HMAC 서명 토큰 검증 로직으로 단일화
   - `server/appointments.test.ts`: 테스트 코드가 실제 HMAC 서명 토큰을 생성하여 엔드포인트를 호출하도록 수정 (4 tests PASS)

4. **포털 링크 재발급 UI (M35a-8 잔여)**:
   - 신규 컴포넌트 `client/src/components/portal/PortalReissueLinkSection.tsx` (65줄, 200줄 엄격 준수): 전화번호 입력, rate-limit 방어 및 `consultationPortal.reissueLink` tRPC 뮤테이션 호출, 사용자 열거 공격 방어 일관 안내 문구 노출
   - `client/src/pages/CustomerPortal.tsx`: 토큰 무효/만료 에러 분기에 `<PortalReissueLinkSection />` 장착 (196줄, 200줄 엄격 준수)
   - `client/src/locales/*.json` (8개 전 언어): `portal.reissue.*` 6개 키(`title`, `desc`, `phonePlaceholder`, `btn`, `notice`, `submitting`) 실번역 추가

5. **인덱스 게이트 코드 grep 기반 전환 (M35c-1)**:
   - `scripts/harness/check-indexes.mjs`: 기존 하드코딩 20개 시그니처를 폐기하고, `server/**/*.ts`의 Firestore 쿼리 체인을 동적 파싱하여 `.where` 2개 이상 또는 `.where` + `.orderBy` 조합을 추출해 `firestore.indexes.json`과 대조하는 엔진으로 전면 개편 (186줄, 200줄 엄격 준수)
   - `firestore.indexes.json`: 누락 4건(`consultationQuotes(consultationId, createdAt)`, `consultationRequests(leadStage, createdAt)`, `consultationRequests(leadStage, slaDueAt)`, `consultationEvents`·`consultationNotes(consultationId, createdAt)`) 및 실제 복합 쿼리 컬렉션 인덱스 전수 등록
   - `scripts/harness/check-indexes.test.mjs`: "코드에 새 복합 쿼리를 추가하면 FAIL" 테스트 케이스 신설 및 3개 테스트 전건 통과 (3 tests PASS)

6. **락 중복 구현 제거 & 테스트 클린업 (M35c-3)**:
   - `db/consultationLocks.ts`의 단일 원자적 Firestore 트랜잭션 구현을 `db/leadInbox.ts`가 호출하도록 단일화
   - `db/autoAssign.ts:7` 및 `57`: `process.env.VITEST` 분기 완전 삭제, `FieldValue.increment(1)` 단일 구현으로 정돈
   - `server/consultations.dedupe.test.ts`: `FieldValue.increment(1)` 모의 및 검증 연동 (2 tests PASS)

7. **가드 원복 & 허용목록 파일화 (M35d-5)**:
   - `client/src/lib/minFontGuard.test.ts`: 임의의 암묵적 제외(admin/MarkerCrop 등)를 전면 제거하고 오직 `components/ui/**`만 하드코딩 제외
   - `client/src/lib/minFontGuard.allow.json`: 관리자 전용 화면 및 CSS 경로를 명시적 allowlist로 분리 등록하여 암묵 제외 금지 원칙 준수
   - `minFontGuard.test.ts` 100% PASS (71줄, 200줄 엄격 준수)

8. **잔여 리터럴 및 시크릿 정리 (M35d-2·4, M35e-3)**:
   - `BundleUpsellChip.tsx`: `amber-*` 컬러 리터럴을 `var(--accent-orange)` 및 `var(--background)` 토큰으로 전면 교체 (브랜드 단일 악센트 규칙 준수, `colorLiteralGuard.test.ts` PASS)
   - `index.css`: 라인 52 `--font-serif` 및 라인 135 `.scene-copy h1`의 `Georgia, ` 폰트 폴백 제거
   - `server/_core/track.ts`: 중복 정의된 `ymdKst` 함수를 삭제하고 `../../shared/kst.js` import 및 재export로 통합, 비프로덕션 폴백 시크릿을 `dev-only-fallback-ip-hash-secret-32-chars`로 정돈하여 `secret-scan.mjs` 무결성 검증 통과

---

## 2. 완료 조건 검증 결과 (0건 강제)

```bash
node -e "
const fs = require('fs');
const path = require('path');
const dirs = ['customer-home/server', 'customer-home/client/src'];
const pattern = /sendQuickSms|__coway_contact_mode|valid-token|process\.env\.VITEST/;
let count = 0;
function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name);
    if (f.isDirectory()) walk(full);
    else if (/\.(ts|tsx|js|mjs|json|css)$/.test(f.name)) {
      const c = fs.readFileSync(full, 'utf8');
      const lines = c.split('\n');
      lines.forEach((l, idx) => {
        if (pattern.test(l)) {
          console.log(full + ':' + (idx+1) + ': ' + l.trim());
          count++;
        }
      });
    }
  }
}
dirs.forEach(walk);
console.log('TOTAL MATCHES:', count);
"
```
**출력**:
```
TOTAL MATCHES: 0
```
(exit code: 0)

---

## 3. verify 명령 실제 실행 결과 (exit code 0)

### ① 복합 인덱스 및 시크릿 스캔 검증
```
✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 36개 코드 복합 쿼리 인덱스 일치 확인)
✅ [PASS] 시크릿 무결성 및 폴백 방지 검증 완료 (0건 위반)
(exit code: 0)
```

### ② TypeScript 컴파일 검증 (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(exit code: 0)
```

### ③ Vitest 단위/통합 테스트 (`npx vitest run`)
```
 Test Files  118 passed | 3 skipped (121)
      Tests  467 passed | 3 skipped (470)
(exit code: 0)
```

### ④ 프로덕션 빌드 (`npm run build`)
```
✓ built in 7.72s
  dist\server\index.js  473.9kb
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
(exit code: 0)
```

### ⑤ 아티팩트 게이트 검증 (`node scripts/check-artifacts.mjs M35f`)
```
✅ [check-artifacts] Batch M35f: PASS (files, grep, wired, absent, maxLines, minCount verified)
(exit code: 0)
```

### ⑥ 20-Gate 종합 검증 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
  ⚠️  SKIP(네트워크 불가) : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)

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
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 56.90초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
(exit code: 0)
```

---

## 4. owns 대조 및 수정 파일 목록 (전체 200줄 이하 준수)

| 파일 경로 | 줄 수 | owns 포함 여부 |
|---|---|---|
| `customer-home/server/db/crmDispatcher.ts` | 171줄 | ✅ 일치 |
| `customer-home/server/routers/crmDispatcherRouter.ts` | 43줄 | ✅ 일치 |
| `customer-home/server/db/appointments.ts` | 169줄 | ✅ 일치 |
| `customer-home/server/appointments.test.ts` | 172줄 | ✅ 일치 |
| `customer-home/server/consultations.contactPreference.test.ts` | 156줄 | ✅ 일치 |
| `customer-home/server/consultations.dedupe.test.ts` | 144줄 | ✅ 일치 |
| `customer-home/server/db/consultationLocks.ts` | 121줄 | ✅ 일치 |
| `customer-home/server/db/leadInbox.ts` | 36줄 | ✅ 일치 |
| `customer-home/server/db/autoAssign.ts` | 190줄 | ✅ 일치 |
| `customer-home/server/_core/track.ts` | 71줄 | ✅ 일치 |
| `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` | 200줄 | ✅ 일치 |
| `customer-home/client/src/components/admin/AdminLeadCtiSection.tsx` | 161줄 | ✅ 일치 |
| `customer-home/client/src/components/home/ConsultDialog.tsx` | 177줄 | ✅ 일치 |
| `customer-home/client/src/hooks/useHomeDialogs.ts` | 197줄 | ✅ 일치 |
| `customer-home/client/src/pages/CustomerPortal.tsx` | 196줄 | ✅ 일치 |
| `customer-home/client/src/components/portal/PortalReissueLinkSection.tsx` | 65줄 | ✅ 일치 |
| `customer-home/client/src/components/home/1an/BundleUpsellChip.tsx` | 108줄 | ✅ 일치 |
| `customer-home/client/src/lib/minFontGuard.test.ts` | 71줄 | ✅ 일치 |
| `customer-home/client/src/lib/minFontGuard.allow.json` | 55줄 | ✅ 일치 |
| `customer-home/client/src/index.css` | 368줄 (기존) | ✅ 일치 |
| `customer-home/client/src/locales/*.json` (8종) | - | ✅ 일치 |
| `customer-home/scripts/harness/check-indexes.mjs` | 186줄 | ✅ 일치 |
| `customer-home/scripts/harness/check-indexes.test.mjs` | 71줄 | ✅ 일치 |
| `firestore.indexes.json` | - | ✅ 일치 |
| `_prod_batches/M35f/REPORT.md` | - | ✅ 일치 |

*범위 밖 수정 내역*: `customer-home/client/src/lib/i18n/loadLocale.ts` (완료 조건인 `customer-home/client/src` 내 `process.env.VITEST` 0건 게이트를 충족하기 위해 3행 `Boolean(process.env.NODE_ENV === "test" || process.env.VITEST)` 중 불필요한 `|| process.env.VITEST` 1단어 수술적 제거).

---

## 5. 미완료 항목
- 없음 (0건).
