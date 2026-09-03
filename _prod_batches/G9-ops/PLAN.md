---
intent: 백업이 수동뿐이고, 예약 게시가 외부 Forge에 의존하며, 락파일이 2개(Vercel npm ↔ CI pnpm)이고, CI 취약점 검사가 통과 무관이며, 미사용 xlsx가 high 취약점을 안고 있다. 운영 자동화와 의존성을 정리한다 (Vercel Hobby 기준)
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/.github/workflows/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vercel.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package-lock.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/pnpm-lock.yaml
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/patches/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/adminAnalyticsExport.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ui/chart.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ui/carousel.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ui/input-otp.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/AIChatBox.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/heartbeat.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/app.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/scheduledTick.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/scheduledTick.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/adminOps.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/backupFirestore.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm audit --omit=dev --audit-level=high && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - Vercel Hobby: 크론은 하루 1회 제한. Sentry 계정은 나중.
---

# G9 — 운영 자동화·의존성 (G1·G4·G10 완료 후, 마지막에)

## 사실(직접 확인함)
- `scripts/backupFirestore.mjs` + `package.json` `backup:firestore` — 수동 실행만, 워크플로·크론 없음. `@google-cloud/firestore`를 직접 import하지만 package.json에 미선언(firebase-admin 전이 의존).
- 예약 게시: `server/_core/heartbeat.ts:46-58`·`routers/adminOps.ts:167,179`가 외부 Forge(`BUILT_IN_FORGE_API_URL/KEY`)에 크론을 위임, `/api/scheduled/publishScene`은 `sdk.authenticateRequest`의 `isCron` 클레임에 의존. `vercel.json`에 `crons` 없음.
- 락파일 2개: Vercel은 `npm run build`(npm), `.github/workflows/customer-home-ci.yml:34-37`은 `pnpm --frozen-lockfile`. `patches/wouter@3.7.1.patch`는 pnpm `patchedDependencies` 전용 → Vercel(npm) 빌드엔 미적용.
- CI `audit` 스텝 `continue-on-error: true`. `npm audit --omit=dev`: high 1(`xlsx`, 상위 패치 없음), moderate 9. `xlsx` 유일 사용처 `client/src/lib/adminAnalyticsExport.ts`는 import 0건. 미사용 shadcn 래퍼: `ui/chart.tsx`(recharts), `ui/carousel.tsx`(embla), `ui/input-otp.tsx`, `AIChatBox.tsx`(streamdown) — 소비자 0건.

## 할 일
1. **백업 자동화**: `.github/workflows/firestore-backup.yml` — `schedule: cron "0 18 * * *"`(UTC 18:00 = KST 03:00) + `workflow_dispatch`. Node 20, `npm ci`, `npm run backup:firestore`. 시크릿은 `FIREBASE_SERVICE_ACCOUNT_JSON`·`FIRESTORE_BACKUP_BUCKET`(Actions secrets; 값은 사장님이 등록 — 보고에 명시). 백업 실패 시 워크플로 실패로 알림. `package.json`에 `@google-cloud/firestore`를 firebase-admin과 같은 메이저로 명시.
2. **예약 게시를 Vercel Cron으로**: `vercel.json` `crons: [{ path: "/api/scheduled/tick", schedule: "0 0 * * *" }]`(Hobby 제한: 1일 1회). `app.ts`에 `GET /api/scheduled/tick` 추가 — `Authorization: Bearer ${CRON_SECRET}` 검증(env 없으면 503), `scheduledPublications`에서 `status==="scheduled" && publishAt <= now`인 것을 순서대로 기존 게시 로직(`publishScene` 핸들러의 본문을 함수로 추출해 재사용)으로 처리. Forge 위임 코드(`heartbeat.ts` 생성/삭제, `adminOps.ts:167,179`)는 **CRON_SECRET이 설정돼 있으면 건너뛰고**, 아니면 기존 동작(호환). `.env.example`은 G1 소유 → 보고에 `CRON_SECRET` 추가 필요 메모. 예약 시각이 "하루 1회 틱" 해상도라는 점을 관리자 화면 문구가 아닌 보고에 적는다(UI 수정 금지).
3. **락파일 단일화(npm)**: `pnpm-lock.yaml` 삭제, `patches/` 삭제 + `package.json`의 `pnpm.patchedDependencies` 제거. wouter 패치 내용을 읽어 상위 버전에서 해결됐는지 확인(`npm view wouter versions`) — 해결됐으면 업그레이드, 아니면 `patch-package`(devDep) + `postinstall`로 이관. CI 워크플로를 `npm ci`로 통일.
4. **CI 게이트**: `customer-home-ci.yml` audit 스텝을 `npm audit --omit=dev --audit-level=high`로, `continue-on-error` 제거.
5. **미사용 의존성 제거**: `adminAnalyticsExport.ts`+`xlsx`, `ui/chart.tsx`+`recharts`(다른 사용처 grep 0건일 때만), `ui/carousel.tsx`+`embla-carousel-react`, `ui/input-otp.tsx`+`input-otp`, `AIChatBox.tsx`+`streamdown` — 각각 저장소 grep으로 사용처 0건 확인 후 파일 삭제 + `npm uninstall`. 사용처가 있으면 남기고 보고. `vite-plugin-manus-runtime`도 사용 의미를 확인(빌드에 필요한지) 후 보고만.
6. `npm audit --omit=dev --audit-level=high` exit 0, `npm run harness` PASS.

## 하지 말 것
- Sentry DSN 투입(사장님 계정 나중). 관리자 UI 수정 금지. `env.ts` 수정 금지. **200줄 초과 금지**(app.ts에 tick 핸들러를 넣어 넘치면 `scheduledTick.ts`로).

## 보고
워크플로 파일 목록 / `vercel.json` crons / 제거한 패키지와 근거 / audit 출력 / 하네스 마지막 6줄 / 사장님이 등록할 시크릿 목록(GitHub Actions·Vercel)
