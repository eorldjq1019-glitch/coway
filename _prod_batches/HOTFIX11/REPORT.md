# HOTFIX11 — Firestore Timestamp 패키지 단일화 검증 리포트

## 1. 개요 및 목적
- **목적**: 프로덕션 관리자 MFA 등록 시 `@google-cloud/firestore`(7.11.6 직접 의존)와 `firebase-admin@14.3.0` 내장 `@google-cloud/firestore`(8.7.1) 간 Timestamp 클래스 불일치로 인한 500 에러("Detected an object of type Timestamp that doesn't match the expected instance (mfa.updatedAt)") 해결.
- **조치**: 서버 6개 파일의 Timestamp import를 `firebase-admin/firestore`로 단일화하고, `package.json`에서 `@google-cloud/firestore` 직접 의존 제거 및 lock 갱신. `server/firestoreTimestampSource.test.ts` 추가.

## 2. 수정한 파일 목록 (owns 대조)
- `customer-home/server/db/intakePackets.ts` (owns 일치)
- `customer-home/server/db/partnerBankAccounts.ts` (owns 일치)
- `customer-home/server/db/portalMessages.ts` (owns 일치)
- `customer-home/server/db/sensitiveEnvelopes.ts` (owns 일치)
- `customer-home/server/db/sharedPlans.ts` (owns 일치)
- `customer-home/server/db/userMfa.ts` (owns 일치)
- `customer-home/package.json` (owns 일치)
- `customer-home/package-lock.json` (owns 일치)
- `customer-home/server/firestoreTimestampSource.test.ts` (신규, owns 일치)
- `_prod_batches/HOTFIX11/REPORT.md` (신규, owns 일치)

## 3. npm ls @google-cloud/firestore 전/후 비교

### [전 (Before)]
```
rental-home-experience@1.0.0 C:\Users\cs376\안티그래비티\코웨이\customer-home
+-- @google-cloud/firestore@7.11.6
`-- firebase-admin@14.3.0
  `-- @google-cloud/firestore@8.7.1
```

### [후 (After)]
```
rental-home-experience@1.0.0 C:\Users\cs376\안티그래비티\코웨이\customer-home
`-- firebase-admin@14.3.0
  `-- @google-cloud/firestore@8.7.1
```

## 4. instanceof 되돌림 FAIL 검증 출력

`userMfa.ts`의 `Timestamp` 생성을 `@google-cloud/firestore` 7.x 사본(또는 비호환 인스턴스)으로 되돌렸을 때 vitest 검증 실패(FAIL) 출력:

```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ❯ server/firestoreTimestampSource.test.ts (3 tests | 2 failed) 39ms
   × Firestore Timestamp Source & Instance Integrity > (b) userMfa.ts가 생성하는 mfa.updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다 8ms
     → expected Timestamp{} to be an instance of Timestamp
   × Firestore Timestamp Source & Instance Integrity > (b-2) confirmUserMfa가 생성하는 mfa.updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다 1ms
     → expected Timestamp{} to be an instance of Timestamp

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  server/firestoreTimestampSource.test.ts > Firestore Timestamp Source & Instance Integrity > (b) userMfa.ts가 생성하는 mfa.updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다
AssertionError: expected Timestamp{} to be an instance of Timestamp
 ❯ server/firestoreTimestampSource.test.ts:92:35
     90|     expect(payload).not.toBeNull();
     91|     expect(payload.mfa).toBeDefined();
     92|     expect(payload.mfa.updatedAt).toBeInstanceOf(AdminTimestamp);
       |                                   ^
     93|     expect(payload.mfa.updatedAt instanceof AdminTimestamp).toBe(true);
     94|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  server/firestoreTimestampSource.test.ts > Firestore Timestamp Source & Instance Integrity > (b-2) confirmUserMfa가 생성하는 mfa.updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다
AssertionError: expected Timestamp{} to be an instance of Timestamp
 ❯ server/firestoreTimestampSource.test.ts:101:38
     99|     const payload = getCapturedPayload();
    100|     expect(payload).not.toBeNull();
    101|     expect(payload["mfa.updatedAt"]).toBeInstanceOf(AdminTimestamp);
       |                                      ^
    102|     expect(payload["mfa.updatedAt"] instanceof AdminTimestamp).toBe(true);
    103|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯

 Test Files  1 failed (1)
      Tests  2 failed | 1 passed (3)
```

## 5. Verify 명령 검증 결과

명령: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX11 && npx vitest run server/firestoreTimestampSource.test.ts server/mfa.router.test.ts && npm run build && npm run harness`

1. **check-artifacts**:
   - `Batch HOTFIX11: PASS (files, grep, wired, absent, maxLines, minCount verified)` (exit 0)
2. **vitest run (firestoreTimestampSource + mfa.router)**:
   - `server/firestoreTimestampSource.test.ts (3 tests) 33ms`
   - `server/mfa.router.test.ts (14 tests) 6745ms`
   - `Test Files 2 passed (2), Tests 17 passed (17)` (exit 0)
3. **build**:
   - `vite build` + `esbuild` server bundling 성공 (exit 0)
4. **harness**:
   - `총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 48.89초)` (exit 0)

## 6. 미처리 항목
- 없음 (전 항목 완료).

## 7. 발견 사항 (범위 밖 미수정)
- `customer-home/scripts/backupFirestore.mjs:2`에 `import firestorePkg from "@google-cloud/firestore";`가 존재하나, PLAN.md `owns` 범위 밖이므로 손대지 않고 보존함.
