---
intent: FLAGREAD1 — MENUFLAG2 가 기능 스위치 문서 menu_dashboard 를 하나 더해 스위치 조회 1회가 문서 6건에서 7건을 읽게 됐다. 관리자 QA 실측 시간 캐시 합계가 3회×7 = 21 로 상한 20 을 넘어 reads-budget 게이트가 실패한다. 상한을 실측값 21 로 올리고 근거 주석과 고정 시험을 같이 고친다(래칫: 실측 그대로, 여유 없음)
risk: low
bundle: "배포 직전 하네스에서만 드러난 읽기 예산 상한 한 줄과 그 고정 시험이라 MENUFLAG2 묶음의 마지막 보정으로 단독 처리"
owns:
  - "customer-home/scripts/check-read-budget.mjs"
  - "customer-home/scripts/check-read-budget.test.mjs"
tests_checked: "클로드가 11-22 레인 HEAD 189def0 에서 확인: TIME_CACHED_TOTAL_CAP 를 쓰는 곳은 check-read-budget.mjs 18·60·61줄과 check-read-budget.test.mjs 6·123·128·129줄뿐(저장소 grep). facts-full.json ux.reads 의 system_feature_flags 는 /admin/approvals 7·/admin/partner-hub 7·/admin/partner-campaigns 7 = 21. 하네스 로그 A:/lanes/_rv/coway-189def07-20261122_2118.log 의 reads-budget 실패 문구는 '시간 캐시 컬렉션 합계 21건 > 상한 20'."
owns_source: "클로드가 직접 읽음: check-read-budget.mjs 10-18줄(16줄 TIME_CACHED_COLLECTIONS, 17줄 QAGATE1 주석, 18줄 상한), 60-61줄 판정·오류 문구. check-read-budget.test.mjs 117-136줄(117줄 'cap+1 fail' 시험은 상수를 참조해 손대지 않음, 128-136줄 QAGATE1 고정 시험)."
verify: cd customer-home && npx vitest run scripts/check-read-budget.test.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# FLAGREAD1 — 시간 캐시 읽기 상한 20 → 21

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 이 두 파일 말고는 고치지 마라.

## 할 일 (순서대로)

### 1. 시험 먼저 — `scripts/check-read-budget.test.mjs` 128-136줄

128줄 시험을 아래로 바꾼다(이름·단언 모두). 단언 수는 3개 그대로다.

```js
  it("FLAGREAD1: 시간 캐시 상한은 21 이고 21 은 통과, 22 는 실패", () => {
    expect(TIME_CACHED_TOTAL_CAP).toBe(21);
    const makeFacts = (count) => ({
      lane: { commit: headCommit },
      ux: { reads: { "/admin": { total: count, byCollection: { system_feature_flags: count } } } },
    });
    expect(judgeReadBudget(makeFacts(21), { "/admin": 100 }, baseDir).pass).toBe(true);
    expect(judgeReadBudget(makeFacts(22), { "/admin": 100 }, baseDir).pass).toBe(false);
  });
```

117줄 `checks lane-wide total cap for time-cached collections (12 pass, cap+1 fail)` 시험은 손대지 마라.

### 2. `scripts/check-read-budget.mjs` 17-18줄

17줄 주석을 아래 한 줄로 바꾸고, 18줄 값을 21 로 바꾼다.

```js
// QAGATE1·FLAGREAD1: 파트너 스위치 서버 차단(FLAGGATE1)이 캐시 만료 뒤 첫 화면에서 스위치 문서를 읽는다. MENUFLAG2 가 menu_dashboard 를 더해 문서 7건, 실측 21 = 3회×7. 스위치 문서를 더하면 3씩 늘어난다. 운영에선 공개 스위치 조회가 어차피 30초마다 캐시를 채워 실제 읽기는 늘지 않는다
export const TIME_CACHED_TOTAL_CAP = 21;
```

60-61줄 판정과 오류 문구는 그대로 둔다.

## 금지

- 상한을 21 이 아닌 값(예: 25·30·Infinity)으로 올리지 마라.
- TIME_CACHED_COLLECTIONS 를 바꾸거나 판정(60줄)을 느슨하게 하지 마라.
- 다른 시험을 지우거나 skip 하지 마라.
- `_prod_batches/` 의 facts·reads-budget.json 을 고치지 마라(QA 재실행은 클로드가 한다).

## 허용

- 위 두 파일의 지정한 줄만 고친다.
- 끝나면 커밋한다:

git commit -m "fix(qa): FLAGREAD1 시간 캐시 읽기 상한 21 — MENUFLAG2 스위치 문서 7건(3회×7)"
