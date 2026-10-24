---
intent: PL-OPS1 — 운영 대시보드(/insights) 숫자 오류 3건(10-25 운영 읽기 실테스트에서 확인). ① 기기 칸이 이벤트 건수를 그대로 `%` 로 찍어 "모바일 78% / PC 124%"(합 202%). ② 일별 추이 범례 "방문자 (41)" 은 날짜별 고유 방문자를 더한 값이라 KPI 카드 "방문자 21명"(기간 전체 고유)과 어긋난다. ③ 유입 경로 표가 번역 없는 코드 'store' 를 "기타(store)" 로 찍고 옆에 "(store)" 를 한 번 더 붙인다.
risk: low
owns:
  - customer-home/server/db/opsDashboard.ts
  - customer-home/client/src/components/admin/ops/OpsDailyChart.tsx
  - customer-home/client/src/components/admin/ops/OpsChannelTable.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/server/ops1.devices.test.ts
  - customer-home/client/src/components/admin/ops/ops1.numbers.test.tsx
  - _prod_batches/REPORT_PL-OPS1.md
owns_source: 클로드 확인(main 3980f05) — 기기: server/db/opsDashboard.ts:192-195 가 analyticsSummary.ts 의 devices(이벤트 건수 mobile/desktop/bot) 를 그대로 넘기고 AdminOpsDashboard.tsx:138,145 가 `{n}%` 로 표시. 범례: OpsDailyChart.tsx:27-28 이 daily[].visitors(날짜별 고유) 합계를 범례에 표시(opsDashboard.ts:123,133). KPI 는 opsDashboard.ts:176 uniqueVisitors(기간 고유). 유입: OpsChannelTable.tsx:19-26 getLabel 이 `inbox.source.<code>` 없으면 `기타(code)`, :64 가 `(code)` 를 또 붙임. ko.json:695-698 에 promo·agent·home_form·home_tour 만 있고 store 없음. 기존 시험: server/opsDashboard.test.ts:129(애널리틱스 없으면 devices null — 유지), client/src/pages/AdminOpsDashboard.test.tsx:163(목 데이터 devices 70/30 — 화면 쪽 안 바꾸므로 유지). 도움말 원장 /insights sourceFiles 는 AdminOpsDashboard.tsx 하나라 이 계약은 해시 영향 없음(AdminOpsDashboard.tsx 수정 금지).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-OPS1 — 운영 대시보드 숫자 오류 3건

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만 쓴다. 커밋 `fix(coway): PL-OPS1 운영 대시보드 숫자 — 기기 비율이 건수를 %로 찍던 것, 방문자 범례가 날짜별 합이던 것, 유입 코드 중복 노출` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저**
   - `server/ops1.devices.test.ts`: opsDashboard.ts 의 요약 생성 함수(현재 devices 를 만드는 export 함수 — 파일을 읽고 그 함수를 직접 호출, 기존 `server/opsDashboard.test.ts` 의 호출 방식을 따라라)에 analytics.devices = { mobile: 78, desktop: 124, bot: 5 } 를 넣으면 결과 devices 가 `{ mobile: 39, desktop: 61 }`(반올림, 합 100). { mobile: 0, desktop: 0 } 이면 `{ mobile: 0, desktop: 0 }`. { mobile: 1, desktop: 2 } 이면 `{ mobile: 33, desktop: 67 }`. analytics 없으면 null(기존과 같음).
   - `client/src/components/admin/ops/ops1.numbers.test.tsx`(jsdom): (a) OpsDailyChart 에 daily 두 날 visitors 20·21 을 주면 화면에 "41" 이 없고 방문자 범례 글자는 있다. (b) OpsChannelTable 에 channels [{channel:"store",label:"store",leads:1,won:1}] 를 주면 "스토어 사이트" 가 보이고 "(store)"·"기타(store)" 글자는 없다. (c) 모르는 코드 "zzz" 는 "기타(zzz)" 한 번만(뒤에 "(zzz)" 중복 없음). i18n 은 기존 시험의 목·provider 방식을 따른다(`client/src/pages/AdminOpsDashboard.test.tsx` 참고).
   단일 vitest(--testTimeout=20000)로 두 파일이 지금 실패하는지 확인.
2. `server/db/opsDashboard.ts` 192-195: mobile·desktop 건수(bot 제외)로 비율 계산 — `total = m + d; mobilePct = total ? Math.round(m / total * 100) : 0; desktopPct = total ? 100 - mobilePct : 0`. analytics 없으면 null 그대로.
3. `OpsDailyChart.tsx`: 방문자 범례에서 `({totalVisitors?.toLocaleString()})` 숫자만 뺀다(라벨·truncated 안내는 유지). 쓰이지 않게 된 totalVisitors 계산은 isEmpty 판정에 계속 쓰이면 남기고, 아니면 지운다.
4. `OpsChannelTable.tsx`: 64행의 `<span …>({item.channel})</span>` 삭제.
5. `ko.json`: 698행 `"inbox.source.home_tour"` 다음에 `"inbox.source.store": "스토어 사이트",` 한 줄 추가(쉼표·JSON 유효성 확인).
6. 단일 vitest 2파일 + `server/opsDashboard.test.ts` + `client/src/pages/AdminOpsDashboard.test.tsx` 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 시험 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: AdminOpsDashboard.tsx 수정(도움말 해시가 바뀐다), analyticsSummary.ts 수정(개발자 화면이 건수를 쓴다), 다른 로케일 파일 수정, 기존 시험 단언 삭제·약화, 하네스·검사 스크립트 수정.
- 해도 된다: 새 시험 파일 2개, 위에 적힌 줄 수정.
