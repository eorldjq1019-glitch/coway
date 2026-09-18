---
intent: "관리자 전수 검증 Q2b — A1·A2·B 계층 중 화면이 있는 mutation 68건(expected.json write-safe)을 에뮬레이터 레인에서 실제 버튼·폼으로 일으키고, 같은 화면 재조회 값과 Firestore 문서 필드를 단언하는 시나리오. 집합 완전 일치·skipped 0 이 완료 조건"
risk: medium
owns_source: 'ls scripts/admin-qa/drive.mjs scripts/admin-qa/selectors.mjs scripts/admin-qa/scenarios/routes-all.mjs'
owns:
  - scripts/admin-qa/scenarios/write-safe-*.mjs
  - scripts/admin-qa/selectors.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q2b.json
  - _prod_batches/REPORT_Q2b.md
verify: node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2b.json && npm run harness && node scripts/check-artifacts.mjs Q2b
attempt: 1
prior_failure:
  - Q2a 1차: routes-all 이 `networkidle` 로 /admin/visitors 에서 영원히 대기했다. 시나리오에서도 `networkidle` 금지, 동작 완료는 UI 값 변화(locator waitFor) 로 기다린다
open:
  - none
---

# Q2b: write-safe 68 시나리오

**먼저 읽어라**: `_prod_batches/ADMIN_FULL_QA_20260918/PLAN_MASTER.md` §0·F6·F7·F16·F17·F18·§4-Q2b, `expected.json`(`groups["write-safe"]` 68개 id — **수정 금지**), `MUTATION_TIERS.md`(각 id 의 화면 파일:행 열), 그리고 Q2a 가 만든 `scripts/admin-qa/drive.mjs`(시나리오 인터페이스)·`assert.mjs`(judge)·`selectors.mjs`·`scenarios/routes-all.mjs`(작성 예시).

## 절대 규칙
- 포그라운드만. 에뮬레이터·dev 서버는 lane.mjs 만. 시작 시 하네스 금지, 마지막 1회. 셸 env 프리픽스·`bash -c`·백그라운드·`networkidle` 금지.
- 프로덕션 쓰기 0(레인 가드가 막지만, `--emulator` 없이 lane.mjs 를 부르지 마라). 비밀번호·TOTP·MFA 시크릿 금지 — `securityMfa.enroll.start` 는 **시작 버튼까지만**(QR·시크릿을 읽거나 저장하지 않는다). Auth 쓰기 금지(F3).
- `data-testid` 소스 추가 금지 → `selectors.mjs` 에 등록. 소스(`client/**`, `server/**`) 수정 금지. 시나리오가 UI 로 mutation 을 못 일으키면 **skip 이 아니라 `open` 보고**(REPORT 의 "미달성" 표에 id·이유·파일:행). 클로드가 `allowedSkips` 에 넣을지 결정한다.
- 시나리오 파일은 라우터별로 나눈다(`write-safe-admin.mjs`, `write-safe-adminOps.mjs`, `write-safe-partnerAdmin.mjs` …), 각 200줄 이하. 새 의존성 금지.
- 끝에 `git add <owns> && git commit -m "Q2b: write-safe 68 시나리오"`.

## 1. 시나리오 규약 (drive.mjs 인터페이스 그대로)
```js
export default [{
  id: "adminOps.createTag",                 // expected.json 의 id 문자열과 정확히 일치
  page: "/admin/tags",
  run: async ({ page, adminDb, relogin, base }) => {
    // 1) 화면에서 실제 버튼·폼으로 mutation 을 일으킨다 (selectors.mjs 의 셀렉터)
    // 2) 같은 화면을 재조회해 값이 반영됐는지 locator.waitFor 로 기다린다 → ui
    // 3) 문서 단언 좌표를 돌려준다 → assert.mjs 가 adminDb 로 재조회
    return { ui: "QA_TAG_01 목록에 표시", doc: { collection: "catalogTags", id, field: "label", expected: "QA_TAG_01" } };
  },
}];
```
- **A1 17건**: create→update→delete 를 **한 시나리오**(id 는 create 의 것)로 묶되, update·delete 의 id 도 expected 에 있으므로 각각 별도 시나리오로 등록해 **같은 흐름을 나눠 실행**한다(예: `products.upsert` 시나리오가 만든 id 를 모듈 스코프 변수에 두고 `products.delete` 시나리오가 사용 + 마지막 `doc.expected: "__absent__"`). 실행 순서는 파일 내 배열 순서다.
- `products.upsert` → `visible=false`, `partnerAdmin.upsertHeroSlide`/`upsertCareerCard` → `enabled=false`. 화면에 토글이 없으면 `open` 보고.
- **A2·B**: 문서가 남아도 된다(에뮬레이터). 대상이 필요한 mutation 은 Q1 시드 문서(consultationRequests 10건 등)를 쓰되 **시드 문서를 삭제하지 않는다**.
- 값은 전부 `QA_` 접두어. 시나리오 간 충돌 방지를 위해 id 에 seq.
- **F18 세션 3건**(`admin.revokeSession`·`admin.forceLogout`·`auth.logout` 중 write-safe 에 있는 것)은 `expected.json.sessionLast` 에 있어 drive 가 마지막으로 정렬하고 `relogin` 한다 — 시나리오 안에서 재로그인을 직접 하지 않는다.
- **F16 any 캐스트 4곳**(PartnerOnboardingQuestWidget.tsx:20,21 / PartnerTokenIssuer.tsx:54,59)에 해당하는 id 는 실제 클릭 후 서버 응답(네트워크 응답 status 200, `page.waitForResponse`)과 문서 변화 둘 다 단언. 응답이 없으면 FAIL.
- 로그인 계정은 시드된 QA 계정(**president**, F6). president 권한으로 못 누르는 화면(super_admin 전용 `/admin/developer-console`·`/admin/callcenter`)의 mutation 이 write-safe 에 있으면 `open` 보고.

## 2. selectors.mjs 확장
- 페이지별로 이 배치가 쓰는 셀렉터 전부 등록(role/name 우선). 라벨 문자열은 **소스에서 읽어** 적는다(`client/src/pages/Admin*.tsx`, `components/admin/**`, 로케일 파일). 추측 금지.

## 3. 완료 조건 (assert.mjs judge 가 강제)
- facts-q2b `summary.scenarios` = `{ total: 68, pass: 68, fail: 0, skipped: 0 }`, `routes` = 31/0. id 집합이 expected 와 **완전 일치**(초과·누락 FAIL).
- 미달성이 있으면 verify 는 exit 1 이다. 그 경우 **REPORT 에 "미달성" 표**(id | 이유 | 파일:행)를 남기고, 나머지는 전부 통과시킨 상태로 커밋한다(부분 커밋 허용 — 클로드가 allowedSkips 를 정한 뒤 재시도).

## 4. REPORT_Q2b.md
- verify 3단계 출력·exit. facts-q2b summary 원문. 시나리오 68건 표(id | 누른 것 | ui | doc expected/actual | pass). 미달성 표. 하네스 전문(마지막 1회).
