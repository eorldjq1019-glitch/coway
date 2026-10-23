---
intent: PL-HK4 — 사장님 10-23 "관리자에서 세컨드잡 요일 조정 저장까지 했는데 세컨드잡에는 안 막히는데?". 클로드 확인: 운영 설정 applyLockedWeekdays = [2,4](화·목) 저장됨, 서버(server/applyDayLock.ts)도 그 요일 제출을 거부한다. 그런데 신청 화면은 **잠금 요일 당일에만** 안내를 띄우고(ApplyDayLockNotice 가 isDayLocked 아니면 null), '상담 가능 요일' 칸에서 잠근 요일을 그대로 고를 수 있어 다른 날엔 적용이 안 된 것처럼 보인다. 잠근 요일을 항상 보여 주고 선택도 막는다. **운영(origin/main 6bf2de2) 기반 — 세컨드잡만 따로 반영할 작업.**
risk: low
owns:
  - partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Apply.dayLock.test.tsx
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/pages/hk4.test.tsx
  - _prod_batches/REPORT_PL-HK4.md
owns_source: 클로드 확인(origin/main 6bf2de2 + 운영 public.config) — partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx:28-32 isDayLocked(KST 요일 includes), :34-41 formatLockedDaysText("화·목" 형식), :48-62 `ApplyDayLockNotice` — `if (!isDayLocked(lockedWeekdays, now)) return null;`, 당일 문구 "오늘(○요일)은 신청을 받지 않습니다. 잠금 요일: ○·○. 다른 요일에 다시 신청해 주세요."(빨간 경고) / Apply.tsx:61 `isLocked`, :147 `<ApplyDayLockNotice lockedWeekdays={configData?.applyLockedWeekdays} />`, :154 '상담 가능 요일' fieldset — `weekdayOptions.map((day) => <label …><input type="checkbox" checked={preferredDays.includes(day)} …>`(day 는 "월"~"일" 문자열), :170 제출 버튼 disabled 에 isLocked / 서버 거부 partners-recruiting/server/applyDayLock.ts:13 / 기존 시험 Apply.dayLock.test.tsx, Apply.test.tsx.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-HK4 — 신청 잠금 요일을 늘 보이게, 고를 수 없게

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. **실패하는 시험 먼저**(hk4.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-HK4-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **안내 늘 표시**: ApplyDayLockNotice — 잠금 요일 목록이 비어 있으면 null(지금과 같음). 비어 있지 않은데 **오늘이 잠금 요일이 아니면** 회색 안내 `<div data-testid="apply-day-lock-info" className="p-3 mb-4 rounded-xl text-sm border border-border text-muted-foreground">{화·목}요일에는 신청을 받지 않아요. 다른 요일에 신청해 주세요.</div>`(요일 부분은 formatLockedDaysText). 오늘이 잠금 요일이면 지금의 빨간 당일 문구 그대로(data-testid apply-day-lock-notice).
2. **요일 선택 막기**: Apply.tsx '상담 가능 요일' 칸에서 잠금 요일(KST_WEEKDAY_SHORT 로 숫자→"월"~"일" 변환)은 checkbox `disabled` + label 에 흐린 스타일과 "(신청 불가)" 작은 글씨. 저장해 둔 초안(preferredDays)에 잠금 요일이 들어 있으면 처음 렌더 때 빼고 시작한다. 제출 버튼 규칙(isLocked)은 그대로.
3. 시험 hk4.test.tsx: 잠금 [2,4]·오늘 금요일(now 주입 또는 시스템 시간 고정) → 회색 안내 "화·목요일에는 신청을 받지 않아요" 표시, 빨간 경고 없음, 화·목 체크박스 disabled, 월 체크박스 enabled / 오늘이 목요일 → 빨간 경고·제출 버튼 disabled / 잠금 없음 → 안내 없음·모든 요일 enabled. 기존 Apply.dayLock.test.tsx 기대값이 바뀌면 새 동작으로 갱신(단언 삭제 금지).

## 하지 마라 / 해도 된다
- 하지 마라: 서버 거부 로직·관리자 설정 화면 변경, 시간대 계산 변경.
- 해도 된다: 새 시험 파일.
