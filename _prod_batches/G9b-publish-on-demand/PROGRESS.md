# G9b Progress Tracking

- [x] 1 server/_core/scheduledTick.ts: add runDuePublications with concurrency lock (status: scheduled -> running -> completed/failed) & delete handleScheduledTick / CRON_SECRET
- [x] 2 server/routers/adminOps.ts & server/_core/app.ts: add adminOps.runDuePublications procedure, remove Heartbeat/Forge calls, remove /api/scheduled/* routes, check and remove server/_core/heartbeat.ts
- [x] 3 client/src/hooks/useRunDuePublications.ts & client/src/pages/AdminSceneEditor.tsx: session-cached auto-run + "예약 반영" button
- [x] 4 vercel.json & .env.example: remove crons and Forge/CRON_SECRET env vars
- [x] 5 server/app.factory.test.ts & server/publishOnDemand.test.ts: update/create tests for on-demand publication (5/5 tests PASS)
- [x] 6 client/src/locales/*.json: sync admin.scene.duePublished and admin.scene.runDue (8 languages)
- [x] 7 verify: npm test -- server/publishOnDemand.test.ts server/app.factory.test.ts && npm run harness (14/14 PASS)
