# COWAY-ARCHIVE-FIX-BUNDLE 검증 및 완료 보고서

> **개요**: 전체 검수(codex astra) 반려 2건 조치 완료
> - **A) 감사로그 R2 이관 무결성 강화**: 본문 sha256 검증 + 결정적 직렬화(Timestamp 나노초 보존) + 2단계 기록(`pending` -> `done`/`delete_failed`)
> - **B) 파트너스 하네스 build 게이트 완전화**: 게이트 6 명령을 `npm run build`(서버 esbuild + 번들링 포함)로 교체 및 깨뜨리기 검증 완료

---

## 1. 하네스 검증 결과 요약 (Verify All Exit 0)

- **Customer Home 하네스**: **35 / 35 PASS (Exit Code 0)**, 소요 시간: 59.20초
- **Partners Recruiting 하네스**: **10 / 10 PASS (Exit Code 0)**, 소요 시간: 43.06초

---

## 2. A) `auditLogArchive.ts` — 삭제 전 본문 검증 및 2단계 기록

### (1) A (a)~(e) 테스트 결과 원문 (`npx vitest run server/auditLogArchive.test.ts --reporter=verbose`)

```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > (a) 월별 키 분리: 9월·10월 문서가 각각 분리되어 2개의 ndjson 객체로 업로드된다
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > (b) ndjson 줄 수·id 일치: 한 줄당 1개 JSON 및 id 일치 확인 후 일괄 삭제
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > (c) read-back 불일치 시 skipped + 삭제 0: 검증 실패 시 원본 문서를 삭제하지 않는다
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > (d) storagePut 예외 시 삭제 0: 업로드 실패 시 안전하게 건너뛰고 문서를 보호한다
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > (e) retention_runs 기록 필드: 아카이브 실행 결과가 정확히 기록된다
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > A-4-(a) read-back이 필드 하나 빠진 줄을 돌려주면 삭제 0
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > A-4-(b) Timestamp 나노초 포함 문서가 직렬화→파싱 후 seconds·nanos 보존
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > A-4-(c) 키 순서만 다른 두 입력이 같은 해시
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > A-4-(d) pending → done 순서(스파이 호출 순서 단언)
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > A-4-(e) 삭제 실패 시 delete_failed

 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  23:16:40
   Duration  1.07s
```

### (2) `grep -n "sha256" customer-home/server/db/auditLogArchive.ts` 줄 원문

```text
customer-home/server/db/auditLogArchive.ts:25:function sha256Hex(content: string): string {
customer-home/server/db/auditLogArchive.ts:26:  return crypto.createHash("sha256").update(content, "utf-8").digest("hex");
customer-home/server/db/auditLogArchive.ts:90:          expectedHashes.set(item.id, sha256Hex(line));
customer-home/server/db/auditLogArchive.ts:97:        roundUploadedHashes.push(sha256Hex(payload));
customer-home/server/db/auditLogArchive.ts:109:          if (!expectedHash || sha256Hex(serializeAuditLine(parsed)) !== expectedHash) {
```

### (3) `pending → done` 2단계 기록 코드 인용

```typescript
    if (roundValid) {
      const runRef = await firestore.collection("retention_runs").add({
        runAt: Timestamp.now(), type: "audit_logs_archive", status: "pending", retentionDays: days,
        cutoffDate: Timestamp.fromDate(cutoff), objectKey: roundUploadedKeys[0] ?? "", objectKeys: roundUploadedKeys,
        objectSha256: roundUploadedHashes[0] ?? "", objectSha256s: roundUploadedHashes, ids: snap.docs.length,
        archived: snap.docs.length, deleted: snap.docs.length, skipped: totalSkipped, processedCount: snap.docs.length,
        objectsCount: roundUploadedKeys.length, objects: roundUploadedKeys, triggeredBy: opts?.triggeredBy ?? "cron:archive-audit-logs",
      });

      const updateRun = async (status: string, extra = {}) => {
        if (typeof runRef?.update === "function") await runRef.update({ status, ...extra });
        else if (runRef?.id) await firestore.collection("retention_runs").doc(runRef.id).update({ status, ...extra });
      };

      try {
        const batch = firestore.batch();
        snap.docs.forEach((doc: any) => batch.delete(doc.ref));
        await batch.commit();
        await updateRun("done", { deleted: snap.docs.length });
        totalDeleted += snap.docs.length;
        totalArchived += snap.docs.length;
        roundUploadedKeys.forEach((k) => allObjects.push(k));
      } catch (commitErr) {
        try { await updateRun("delete_failed"); } catch (upErr) { console.error("[auditLogArchive] status update error:", upErr); }
        throw commitErr;
      }
    }
```

---

## 3. B) `partners-recruiting/scripts/harness.mjs` — build 게이트 완전화

### (1) 게이트 6 명령 diff (`git diff partners-recruiting/scripts/harness.mjs`)

```diff
diff --git a/partners-recruiting/scripts/harness.mjs b/partners-recruiting/scripts/harness.mjs
index e027a1a..59814ee 100644
--- a/partners-recruiting/scripts/harness.mjs
+++ b/partners-recruiting/scripts/harness.mjs
@@ -87,7 +87,7 @@ const GATES = [
   { id: 3, name: "i18n", cmd: "npm run check:i18n", run: () => runCmd("npm run check:i18n") },
   { id: 4, name: "assets", cmd: "npm run check:assets", run: () => runCmd("npm run check:assets") },
   { id: 5, name: "prebuild-test", cmd: "node scripts/prebuild.test.mjs", run: () => runCmd("node scripts/prebuild.test.mjs") },
-  { id: 6, name: "build", cmd: "npm run prebuild && vite build && node scripts/build-jsonld.mjs", run: () => runCmd("npm run prebuild && vite build && node scripts/build-jsonld.mjs") },
+  { id: 6, name: "build", cmd: "npm run build", run: () => runCmd("npm run build") },
   { id: 7, name: "brand", cmd: "npm run check:brand", run: () => runCmd("npm run check:brand") },
   { id: 8, name: "test", cmd: "vitest run", run: () => runCmd("vitest run") },
   { id: 9, name: "line-guard", cmd: "client/src·server 200줄 초과 래칫", run: checkLineGuard },
```

### (2) 🔴 깨뜨리기 검증 (Red Test) 출력 원문

`server/_core/index.ts`에 미해결 import 문 삽입 후 `node scripts/harness.mjs 6` 실행:

```text
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ❌ FAIL : 6. build (10.49s)
      ⚠️  > partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-json

------------------------------------------------------------
📊  검증 결과: 총 1개 게이트 중 0개 통과 / 1개 실패 (소요 시간: 10.49초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 6 | build | ❌ FAIL | 10.49s | `npm run build` |

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다.

  - [build] > partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-json
```

원복 후 `git diff server/_core/index.ts` 결과: **0 diff (완전 원복 확인)**.

### (3) 빌드 소요 시간 변화
- **이전 (클라이언트 vite + jsonld 전용)**: 약 6초
- **신규 (npm run build: vite + 서버 esbuild 번들링 + copy-dist + jsonld)**: **8.19초**
- 서버 esbuild 및 번들 복사 검증이 추가되었음에도 소요 시간 증가는 약 2.2초 수준으로 CI 및 로컬 하네스 부담 미미.

---

## 4. 최종 `git diff --stat` (owns 지정 파일만 수정)

```text
 customer-home/server/auditLogArchive.test.ts | 137 ++++++++++++++++++++++----
 customer-home/server/db/auditLogArchive.ts   | 141 ++++++++++++++-------------
 customer-home/server/retention.test.ts       |   5 +-
 partners-recruiting/scripts/harness.mjs      |   2 +-
 4 files changed, 196 insertions(+), 89 deletions(-)
```

- `customer-home/server/db/auditLogArchive.ts`: 167줄 (200줄 엄격 준수)
- `partners-recruiting/scripts/harness.mjs`: 156줄 (200줄 엄격 준수)
- 커밋 규칙 준수: PLAN.md 지침에 따라 커밋/push를 진행하지 않고 완료 보고 상태로 인계합니다.
