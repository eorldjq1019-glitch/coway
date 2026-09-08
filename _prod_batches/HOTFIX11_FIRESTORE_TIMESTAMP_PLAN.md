---
intent: 관리자 MFA 등록이 프로덕션에서 500 — 서버 6개 파일이 `@google-cloud/firestore`(7.11, 직접 의존) 의 Timestamp를 쓰는데 firebase-admin@14는 자기 내장 8.7을 써서 "Detected an object of type Timestamp that doesn't match the expected instance (mfa.updatedAt)"로 update()가 거부된다. 실 Firestore를 안 타는 테스트가 못 잡았다
risk: high
owns:
  - customer-home/server/db/{intakePackets,partnerBankAccounts,portalMessages,sensitiveEnvelopes,sharedPlans,userMfa}.ts
  - customer-home/server/firestoreTimestampSource.test.ts
  - customer-home/package.json
  - customer-home/package-lock.json
  - _prod_batches/HOTFIX11/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX11 && npx vitest run server/firestoreTimestampSource.test.ts server/mfa.router.test.ts && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX11 — Firestore Timestamp 패키지 단일화 (2026-09-07, 사장님 실클릭에서 발견)

## 사실(클로드 확인)
- `npm ls @google-cloud/firestore` → 루트 `7.11.6`(package.json 직접 의존) + `firebase-admin@14.3.0 → 8.7.1` 두 사본.
- `server/db/userMfa.ts:2` `import { Timestamp } from "@google-cloud/firestore"` 외 5파일 동일: `intakePackets.ts`, `partnerBankAccounts.ts`, `portalMessages.ts`, `sensitiveEnvelopes.ts`, `sharedPlans.ts`.
- 나머지 서버 코드 56곳은 `firebase-admin/firestore`에서 가져온다(정상).
- 프로덕션 콘솔: `securityMfa.enroll.start` 500 — "Value for argument dataOrField is not a valid Firestore document. Detected an object of type Timestamp … (found in field mfa.updatedAt) … same NPM package".

## 할 일
1. 6파일의 `@google-cloud/firestore` import를 전부 `firebase-admin/firestore`로 교체(`Timestamp`, `FieldValue`, 타입 등 가져오는 심볼 그대로). 다른 로직 변경 금지.
2. `package.json`에서 `@google-cloud/firestore` 직접 의존 제거(서버·스크립트 어디서도 import 0건이어야 함 — `grep -rn "@google-cloud/firestore" server shared api scripts` 0건). `npm install`로 lock 갱신.
3. 테스트 `server/firestoreTimestampSource.test.ts`: (a) `server/**/*.ts`(테스트 제외) 소스에 `from "@google-cloud/firestore"` 0건 (b) `userMfa.ts`가 만드는 `mfa.updatedAt`이 `firebase-admin/firestore`의 `Timestamp` **instanceof** 통과 — 실제 함수를 호출해 인자로 넘어가는 객체를 목 `update`에서 캡처해 검사. 되돌리면(7.x import) (b)가 실패해야 한다 — REPORT에 되돌림 FAIL 출력 첨부.
4. REPORT: 위 명령 원문, `npm ls @google-cloud/firestore` 전후.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 커밋 제목 `HOTFIX11: Firestore Timestamp 패키지 단일화 (MFA 등록 500 정정)`.
