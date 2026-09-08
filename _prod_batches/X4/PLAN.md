---
intent: 운영 연결 묶음(모바일 우선) — (1) **고객앱 `index.html`에 viewport 메타가 없다**(모바일 주력인데 확대·리플로우가 깨진다), (2) 초기 로드에서 쓰지도 않는 로케일 7개(720KB)를 preload 한다, (3) `promotionRules` 복합 인덱스가 없어 프로모션 규칙 조회가 실패한다, (4) 원천징수 3.3% 계산식이 3갈래라 소액에서 1원씩 어긋난다, (5) 서버 오류가 `console.error`로만 남아 수집되지 않는다, (6) sitemap이 두 앱 모두 없다
risk: medium
owns:
  - customer-home/client/index.html
  - customer-home/vite.config.ts
  - customer-home/client/src/lib/i18n/*.ts
  - customer-home/server/_core/monitoring.ts
  - customer-home/server/_core/monitoring.test.ts
  - customer-home/server/db/partnerSettlements.ts
  - customer-home/server/db/plannerMbo.ts
  - customer-home/server/db/partnerSettlements.test.ts
  - customer-home/shared/withholding.ts
  - customer-home/shared/withholding.test.ts
  - customer-home/client/public/sitemap.xml
  - customer-home/client/public/robots.txt
  - partners-recruiting/client/public/sitemap.xml
  - partners-recruiting/client/public/robots.txt
  - firestore.indexes.json
  - customer-home/scripts/check-index-parity.mjs
  - customer-home/scripts/harness.mjs
  - _prod_batches/X4/**
verify: cd customer-home && node scripts/check-artifacts.mjs X4 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/X4/check_ops.py
attempt: 1
prior_failure:
  - 하네스에 "인덱스와 실제 쿼리 정합" 검사가 없어 `promotionRules` 누락이 통과했다. 정적 게이트를 추가한다
open:
  - none
---
# X4 — 운영 연결 묶음

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. **Firestore 배포·데이터 수정 금지**(인덱스 정의 파일만 고친다). 검증 포그라운드(백그라운드 대기 금지). 커밋 1개 `X4: viewport 메타·로케일 preload 정리·인덱스 정합·원천징수 단일화·서버 오류 수집·sitemap`. REPORT는 명령 출력 원문.

## 사실(클로드 확인, 파일:줄)
- `customer-home/client/index.html`에 `<meta name="viewport">`가 **없다**(빌드 산출물 `dist/index.html`에도 없음 → 소스 누락). 파트너스에는 있다.
- 빌드 산출물 `dist/index.html`이 로케일 청크 7개(en 87KB, id 90KB, ja 99KB, ms 90KB, th 163KB, vi 104KB, zh 83KB = 720KB)를 `modulepreload` 한다. 한국어 방문자도 전부 받는다. 초기 전송 약 1.54MB 중 47%가 미사용.
- `server/db/business.rules.ts:49`가 `promotionRules`를 `.orderBy("priority","asc").orderBy("createdAt","desc")`로 조회하는데 `firestore.indexes.json:70-75`에는 `active ASC + createdAt DESC`만 있다 → 인덱스 오류로 조회 실패.
- 원천징수 계산 3갈래: `partners-recruiting/shared/referralPayout.ts:52-54` `floor(g*0.03)+floor(g*0.003)`(테스트 있음), `customer-home/server/db/partnerSettlementExport.ts:22-24` 동일, `customer-home/server/db/partnerSettlements.ts:71` `floor(g*0.033)`, `customer-home/server/db/plannerMbo.ts:33` `floor(total*0.033)`. gross 999에서 31 vs 32로 갈린다.
- `server/_core/monitoring.ts:3-6` `captureServerError`가 `console.error`만 한다.
- 두 앱 모두 `sitemap*` 파일 0건, `robots.txt`에 `Sitemap:` 지시자 없음.

## 할 일(순서대로)
1. **viewport 메타**: `customer-home/client/index.html`의 `<head>`에 `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`를 추가한다. `maximum-scale`·`user-scalable=no`는 **넣지 말 것**(접근성 위반).
2. **로케일 preload 정리**: 한국어 외 로케일 청크가 초기 `modulepreload`에 들어가지 않게 한다. 방법은 로케일 모듈을 **동적 import**로 바꾸고 vite의 `build.rollupOptions.output.manualChunks`에서 로케일을 분리하되 preload 대상에서 빼는 것. `vite.config.ts`에 `experimental.renderBuiltUrl`이나 플러그인으로 강제 제거하는 편법 대신, **정적 import를 없애는 정공법**으로 하라. 한국어는 초기 번들에 포함해도 된다. 빌드 후 `dist/index.html`의 `modulepreload` 목록에 `ko` 외 로케일이 0건임을 확인해 REPORT에 적어라.
3. **인덱스 정합**: `firestore.indexes.json`에 `promotionRules`용 `priority ASC + createdAt DESC` 복합 인덱스를 추가한다. **배포는 하지 말 것**(사장님이 콘솔에서 배포).
4. **게이트** `customer-home/scripts/check-index-parity.mjs`: `server/db/**`·`server/routers/**`에서 `.orderBy(` 2회 이상 연쇄 또는 `.where(...).orderBy(...)` 조합을 정규식으로 뽑아 컬렉션·필드 목록을 만들고, `firestore.indexes.json`에 대응 인덱스가 없으면 FAIL. 자동 추출이 어려운 동적 쿼리는 스크립트 안 **허용 목록**에 명시적으로 적는다(허용 목록에 이유 주석 필수). 하네스 1계층에 등록. 깨뜨려 확인(인덱스 하나를 임시로 지워 FAIL 출력 후 되돌림, 출력 REPORT에).
5. **원천징수 단일화**: `customer-home/shared/withholding.ts` 신설 — `export function computeWithholding(grossKrw: number): { incomeTax: number; localTax: number; total: number }`로 `floor(g*0.03)` + `floor(g*0.003)` 방식을 **정본**으로 구현한다(파트너 화면이 쓰는 방식). `partnerSettlements.ts:71`·`plannerMbo.ts:33`을 이 함수로 교체한다. `partnerSettlementExport.ts`는 이미 같은 식이면 함수로 교체만 하고 결과가 바뀌지 않아야 한다. 테스트: gross 999·1000·33333·1,000,000 네 케이스의 기대값을 **숫자 리터럴**로 고정하고, 교체 전후 결과가 같은지(1,000,000 등) 확인하는 케이스 포함.
6. **서버 오류 수집**: `server/_core/monitoring.ts`의 `captureServerError`가 오류를 **Firestore `serverErrors` 컬렉션에 기록**하도록 한다(클라이언트 오류 수집 `clientErrors`와 같은 구조·보존 정책 재사용). PII 마스킹, 하루 상한, 중복 억제는 클라이언트 쪽 구현(`server/_core/clientErrorRoute.ts`)을 참고해 같은 수준으로. **외부 서비스 연동 금지**(새 환경변수 금지). 실패해도 원래 흐름을 막지 말 것(try/catch로 삼킴).
7. **sitemap**: 두 앱에 `sitemap.xml`을 만든다. 고객앱은 공개 라우트(홈, 언어별 홈, 약관, 개인정보처리방침), 파트너스는 홈·특장점·활용도구·신청·약관·개인정보처리방침. 도메인은 하드코딩하지 말고 빌드 시 `VITE_SITE_URL`(없으면 상대 경로 생략)로 생성한다. 두 `robots.txt`에 `Sitemap:` 지시자를 추가한다.

## 게이트 `_prod_batches/X4/check_ops.py`
빌드 산출물과 정적 파일을 검사한다(브라우저 불필요).
- (a) `customer-home/dist/index.html`에 `name="viewport"`가 있고 `user-scalable=no`·`maximum-scale`이 없다.
- (b) 같은 파일의 `modulepreload` 목록에 `ko` 외 로케일 청크가 0건. 초기 preload 총 바이트를 계산해 REPORT에 적는다(1차 기준 720KB 감소 확인).
- (c) `firestore.indexes.json`에 `promotionRules`의 `priority ASC + createdAt DESC` 인덱스 존재.
- (d) 두 앱 `dist/sitemap.xml` 존재·XML 파싱 성공·URL 1개 이상, `robots.txt`에 `Sitemap:` 포함.
- (e) `grep`으로 `0.033`이 `server/db/partnerSettlements.ts`·`server/db/plannerMbo.ts`에 0건(공통 함수로 대체됐는지).
- 결과를 `_prod_batches/X4/gate_results.json`에.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
아래 `X4` 키를 `_prod_batches/ARTIFACTS.json`에 **그대로** 추가한다(다른 키 유지, BOM 없이 indent 2). 값 완화·삭제 금지.
```json
"X4": {
  "files": ["_prod_batches/X4/REPORT.md", "_prod_batches/X4/check_ops.py", "_prod_batches/X4/gate_results.json", "customer-home/shared/withholding.ts", "customer-home/scripts/check-index-parity.mjs"],
  "grep": [["customer-home/client/index.html", "name=\"viewport\""],
           ["customer-home/client/index.html", "^(?![^]*user-scalable=no)[^]*$"],
           ["customer-home/scripts/harness.mjs", "check-index-parity"],
           ["customer-home/shared/withholding.ts", "export function computeWithholding"],
           ["customer-home/server/db/partnerSettlements.ts", "^(?![^]*0\\.033)[^]*$"],
           ["customer-home/server/db/plannerMbo.ts", "^(?![^]*0\\.033)[^]*$"],
           ["firestore.indexes.json", "promotionRules"],
           ["customer-home/server/_core/monitoring.ts", "serverErrors"]],
  "wired": [], "absent": ["_prod_batches/X4/patch-artifacts.mjs"], "maxLines": [], "minCount": []
}
```

## 금지·허용
- 새 환경변수 추가 금지(`VITE_SITE_URL`은 이미 쓰이면 재사용, 없으면 도메인 없이 상대 경로로 생성).
- Firestore 인덱스·규칙 **배포 명령 실행 금지**. 정의 파일 수정만.
- 로케일 preload를 없앤다고 번역이 로드되지 않으면 안 된다. 언어 전환 시 정상 동작하는지 테스트로 확인할 것.
- 원천징수 정본을 `0.033` 방식으로 바꾸지 말 것(3%와 0.3%를 각각 내림하는 쪽이 정본).
- 게이트 기준 완화 금지.
