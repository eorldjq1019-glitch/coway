---
intent: 예약 게시를 외부 스케줄러(Vercel Cron + CRON_SECRET, 레거시 Forge 하트비트)에 맡기지 않고, 관리자가 씬 편집 화면을 열거나 "예약 반영" 버튼을 누를 때 기한이 지난 예약을 그 자리에서 처리하는 자체 방식으로 바꾼다. 외부 의존·시크릿·크론 설정이 전부 사라진다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/scheduledTick.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/app.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/heartbeat.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/adminOps.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/publishOnDemand.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/AdminSceneEditor.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useRunDuePublications.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vercel.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/.env.example
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/app.factory.test.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- server/publishOnDemand.test.ts server/app.factory.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G9b — 예약 게시를 "관리자 진입 시 반영" 자체 방식으로 전환

## 사실(직접 확인함)
- `server/_core/scheduledTick.ts`(91줄): `executeScenePublication(publication)`(실제 게시 처리)과 `handleScheduledTick(req,res)`(GET `/api/scheduled/tick`, `CRON_SECRET` Bearer 검증) export.
- `server/_core/app.ts:65` `app.get("/api/scheduled/tick", handleScheduledTick)`, `:67` `app.post("/api/scheduled/publishScene", …)`(Forge 콜백, `sdk.authenticateRequest`의 `isCron` 클레임 의존), `:10` `deleteHeartbeatJob` import.
- `server/routers/adminOps.ts:4` `createHeartbeatJob`·`deleteHeartbeatJob` import, `:164-167` `scheduledPublications`·`scheduledRuns`·`cancelScheduledPublication`·`reschedulePublication`(모두 `firebaseAdminProcedure` = manager). 예약 생성 프로시저도 이 파일에 있음(`createScheduledPublication` 호출부).
- `server/_core/heartbeat.ts`(205줄): 외부 Forge(`BUILT_IN_FORGE_API_URL/KEY`) 크론 등록/삭제/목록. 사용처는 adminOps.ts·app.ts뿐.
- `vercel.json`에 `crons: [{ path: "/api/scheduled/tick", schedule: "0 0 * * *" }]`.
- 클라이언트 예약 UI: `client/src/pages/AdminSceneEditor.tsx`(119줄), `AdminOperationsMonitor.tsx`.
