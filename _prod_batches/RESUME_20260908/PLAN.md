---
intent: agy 사용량 소진(기본 모델 66시간·대체 모델 4시간 40분 대기) 동안 클로드가 진행할 수 있는 데까지 진행했다. 사용량 회복 후 이어서 할 일을 순서대로 정리한다 — ① 스태시에 보관한 A3(관리자 테마) 작업 복원·완료, ② C9·X4를 main에 통합(하네스 게이트 병합 주의), ③ 클린 워크트리 검증, ④ push
risk: high
owns:
  - customer-home/client/src/pages/AdminShell.css
  - customer-home/client/src/pages/AdminShell.tsx
  - customer-home/client/src/pages/AdminSystem.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/pages/AdminDeveloperConsole.tsx
  - customer-home/client/src/pages/AdminMarketingConsents.tsx
  - customer-home/client/src/pages/AdminPartnerMessages.tsx
  - customer-home/client/src/pages/adminPartner/*.tsx
  - customer-home/client/src/pages/Admin*.css
  - customer-home/client/src/components/admin/**
  - customer-home/client/src/App.tsx
  - customer-home/client/src/components/home/ConsentAccordion.tsx
  - customer-home/client/src/hooks/useHomeDialogs.ts
  - customer-home/client/src/locales/*.json
  - customer-home/client/src/**/*.test.tsx
  - customer-home/server/routers/marketingConsents.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/shared/consultationCore.ts
  - customer-home/scripts/harness.mjs
  - _prod_batches/ARTIFACTS.json
  - _prod_batches/A3/**
  - _prod_batches/RESUME_20260908/**
verify: cd customer-home && node scripts/check-artifacts.mjs A3 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/A3/check_admin_ui.py
attempt: 5
prior_failure:
  - 1~2차 agy는 검증 대기에서 멈췄고 REPORT도 없었다. 3~4차는 사용량 소진으로 즉시 종료됐다
  - 클로드가 `-X theirs`로 C9를 cherry-pick 했더니 **하네스에서 게이트 3개(env-doc·firestore-undefined·rbac-parity) 등록이 사라졌다**. 되돌렸다. 이번에는 harness.mjs 충돌을 **두 쪽을 모두 살리는 방향**으로 손으로 병합해야 한다
open:
  - none
---
# RESUME — agy 사용량 회복 후 이어서 할 일

## 현재 상태(클로드가 남긴 그대로)
- `main` HEAD = `f096584` (C8). 그 아래로 P6·P5·A2-FIX·A2·HOTFIX22가 순서대로 들어가 있다.
- **A3(관리자 테마) 작업은 스태시에 있다**: `git stash list` 기준 `A3-shared`(consultationCore 야간 동의 제거)와 `A3-partial`(관리자 화면 58파일). `artifacts-int`는 ARTIFACTS.json이다.
- **C9**(`d01fcb6`)와 **X4**(`5d3fc16`)는 워크트리 `C:/tmp/cw-wt17a`에 커밋돼 있고 main에는 없다.
- A3 게이트 최근 실측: 대비 위반 **126 → 16건**. 나머지 실패 (b)(c)(f)는 아래 참고.

## 순서
### 1단계 — A3 복원과 완료
1. `git stash list`로 확인 후 `A3-partial` → `A3-shared` 순서로 `git stash pop`. 충돌 시 스태시 쪽을 채택.
2. 남은 대비 위반 16건을 0으로 만든다. 실측 유형:
   - `rgb(255,255,255)` on `rgb(246,247,245)` — 흰 글자 버튼의 배경이 라이트 테마에서 밝은 회색이 됐다. 해당 버튼에 브랜드 배경색을 되돌리거나 글자색을 `var(--admin-text-main)`으로. 대상: `/admin/marketing-consents`의 "선택 CSV 내보내기", `/admin/system`의 저장·임계치 버튼 4종.
   - `/admin/developer-console`의 "대시보드로 돌아가기" 버튼 — 흰 글자 on `#d46f3a`(3.42). 배경을 `#a5561e` 정도로 어둡게.
3. 게이트 (b)(c)(f) 실패 원인을 **먼저 진단**하고 REPORT에 적어라. 앱 문제인지 게이트 측정 문제인지 구분할 것.
   - (b) `light_luminance`·`dark_luminance`가 `null` — 게이트가 셸 배경 요소를 못 찾은 것으로 보인다(추정).
   - (c) `admin_opacity` `null`, `consents_opacity` `1` — `/admin`에서 워터마크 요소를 못 찾았고, 동의자 화면에서는 1로 측정됐다(기대 0.1).
   - (d) 콘솔 오류 8건 중 첫 항목이 `TypeError: d.filter is not a function` (AdminDashboard 청크). **이것이 실제 앱 오류인지 게이트 목 데이터 문제인지 반드시 확인**하라. 실제 오류면 그 자체가 S0이다.
   - (f) `system_keys 0, dev_keys 0` — 시스템 설정에서 키 입력이 사라진 것은 의도대로이나, 개발자 센터에도 0으로 잡힌다. 이동이 끝났는지, 게이트가 권한 때문에 못 본 것인지 확인.
4. `REPORT.md`를 반드시 쓰고(1차에 없었다) 커밋 1개: `A3: 관리자 테마 근본 수정·워터마크·가짜 지점 제거·메뉴 검색·API 위치·야간 동의 제거·미구현 화면 정리`.

### 2단계 — C9·X4 통합
5. `git cherry-pick d01fcb6` (C9). **`customer-home/scripts/harness.mjs`가 충돌한다.** 자동 해결(`-X theirs`/`-X ours`) 금지. 두 쪽을 모두 살려라:
```js
import { checkEnvDocGate } from "./check-env-doc.mjs";
import { checkFirestoreUndefinedGate } from "./check-firestore-undefined.mjs";
import { checkRbacParityGate } from "./check-rbac-parity.mjs";
import { checkHardcodedMoneyGate } from "./check-hardcoded-money.mjs";
```
   그리고 `tier1.gates.push(...)`에 기존 게이트 + `hardcodedMoneyGate` + main에 이미 있던 `envDocGate`·`firestoreUndefinedGate`·`rbacParityGate`가 **모두** 들어가야 한다. 병합 후 `grep -c` 로 4개 import가 전부 있는지 확인해 REPORT에 붙여라.
   `_prod_batches/ARTIFACTS.json` 충돌은 `--ours`(main) 채택.
6. `git cherry-pick 5d3fc16` (X4). 같은 원칙.
7. 통합 후 `git show d01fcb6:_prod_batches/ARTIFACTS.json`과 `5d3fc16:...`에서 `C9`·`X4`·`C8` 키를 main ARTIFACTS에 그대로 덮어쓴다. 커밋 `chore(integrate): ARTIFACTS 동기화(C8, C9, X4, A3)`.

### 3단계 — 클린 워크트리 검증
8. `git worktree add --detach C:/tmp/cw-verify HEAD` → 양 앱 `node_modules` 정션 → 고객앱 `npm run check`·`npx vitest run`·`npm run build`·`npm run harness`, 파트너스 `npm run check`·`npm test -- --run`·`npm run build`. 출력 원문을 REPORT에.
9. **알려진 무관 실패 1건**: `server/clientErrorRoute.test.ts`의 204 기대 케이스가 429를 받는다. 레이트리밋 상태가 실행 간 누적돼 생기며 우리 변경과 무관하다(C9 이전 워크트리에서도 재현). 고치지 말고 REPORT에 그대로 적어라.

### 4단계 — push
10. `_prod_batches/N2-push-main/PLAN.md`의 `attempt`를 39로, `intent`를 이번 통합 내용으로 갱신한 뒤 그 플랜대로 `git push origin main` 실행. HEAD 해시는 3단계 검증에 쓴 것과 같아야 한다.
11. 배포 후 확인 순서: 고객앱 `/` 375 렌더 + 콘솔 error 0 → `/api/health` → 실사 뷰 제품 크기 → 파트너스 `/`·`/tools`·`/privacy`. **번들에 이번 기능 표식이 실제로 있는지** grep으로 확인할 것(`MAX_CONTENT_WIDTH_PCT`, `getCardDiscount`, `viewport`).

## 금지·허용
- 자동 병합 전략으로 harness.mjs를 해결하지 말 것. 게이트가 조용히 사라진다.
- 스태시를 버리지 말 것. 충돌하면 스태시 쪽을 채택하고 REPORT에 적어라.
- 대비 게이트 위반을 요소 숨김·텍스트 삭제로 통과시키지 말 것.
- 무관 실패(9번)를 고치려고 레이트리밋 코드를 건드리지 말 것.
