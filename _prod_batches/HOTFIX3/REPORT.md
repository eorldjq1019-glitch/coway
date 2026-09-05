# HOTFIX3 작업 보고서: vercel.json 미존재 함수 패턴 제거

## 1. 4대 의사결정 요약

### 결정 (Decision)
- `customer-home/vercel.json`의 `functions` 객체에서 미존재 함수 패턴인 `"api/cron/aggregate-daily.ts"` 항목을 완전히 삭제하고, 유일한 실제 엔드포인트 번들 진입점을 포괄하는 `"api/**/*.ts"` 패턴만 남겼습니다.
- `customer-home/server/vercelConfig.test.ts`를 신규 작성하여, `vercel.json`의 `functions`에 지정된 모든 키 패턴이 실제 파일(`customer-home/api/**`)과 1개 이상 매칭되는지 `fs.globSync`로 정적 검증하고, Vercel Hobby 제약인 `crons` 키 부재를 영구 가드로 강제했습니다.

### 이유 (Reason)
- 5443265 프로덕션 배포 시 Vercel에서 `"Pattern 'api/cron/aggregate-daily.ts' doesn't match any Serverless Functions"` 오류가 발생하며 5초 만에 배포가 즉각 실패했습니다.
- 실제 우리 프로젝트는 `api/index.ts` 단일 진입점을 사용하며, 모든 `/api/*` 경로는 `vercel.json` rewrites를 통해 `/api/index.ts`로 라우팅됩니다. 따라서 독립 파일로 존재하지 않는 `api/cron/aggregate-daily.ts` 패턴이 `functions`에 정의되어 있으면 Vercel 빌드 파이프라인이 정적 검증 단계에서 크래시됩니다.

### 제약 (Constraint)
- Vercel 플랜이 Hobby이므로 `crons` 키는 절대 추가하지 않습니다(GitHub Actions 스케줄러가 크론을 담당).
- 단일 진입점 원칙: 모든 `/api/*` 요청은 `api/index.ts`가 수신하여 Express/tRPC 앱으로 디스패치합니다.

### 다음 확인 (Next Action)
- 커밋 후 Vercel 프로덕션 빌드 파이프라인 재트리거 시 `Serverless Functions` 매칭 오류 없이 정상 배포 완료 확인.

---

## 2. 항목 되돌림(항목 복원) 시 실패 출력

`customer-home/vercel.json`의 `functions`에 `"api/cron/aggregate-daily.ts"` 항목을 복원했을 때 `server/vercelConfig.test.ts`가 정확히 문제를 감지하고 실패함을 입증하는 출력입니다:

```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ❯ server/vercelConfig.test.ts (4 tests | 2 failed) 24ms
   × vercel.json configuration integrity guard > functions의 모든 키는 실제 존재하는 서버리스 함수 파일과 매칭되어야 한다 14ms
     → vercel.json functions 패턴 "api/cron/aggregate-daily.ts"에 매칭되는 파일이 없습니다. (Vercel 배포 실패 방지): expected 0 to be greater than 0
   × vercel.json configuration integrity guard > 과거 배포 실패 원인: api/cron/aggregate-daily.ts 가 functions에 없어야 한다 5ms
     → expected { maxDuration: 30, memory: 1024 } to be undefined

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  server/vercelConfig.test.ts > vercel.json configuration integrity guard > functions의 모든 키는 실제 존재하는 서버리스 함수 파일과 매칭되어야 한다
AssertionError: vercel.json functions 패턴 "api/cron/aggregate-daily.ts"에 매칭되는 파일이 없습니다. (Vercel 배포 실패 방지): expected 0 to be greater than 0
 ❯ server/vercelConfig.test.ts:29:9
     27|         matches.length,
     28|         `vercel.json functions 패턴 "${pattern}"에 매칭되는 파일이 없…
     29|       ).toBeGreaterThan(0);
       |         ^
     30|     }
     31|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  server/vercelConfig.test.ts > vercel.json configuration integrity guard > 과거 배포 실패 원인: api/cron/aggregate-daily.ts 가 functions에 없어야 한다
AssertionError: expected { maxDuration: 30, memory: 1024 } to be undefined

- Expected: 
undefined

+ Received: 
Object {
  "maxDuration": 30,
  "memory": 1024,
}

 ❯ server/vercelConfig.test.ts:50:61
     48|   it("과거 배포 실패 원인: api/cron/aggregate-daily.ts 가 functions에 …
     49|     const config = readVercelConfig();
     50|     expect(config.functions["api/cron/aggregate-daily.ts"]).toBeUndefi…
       |                                                             ^
     51| 
     52|     // 해당 파일이 존재하지 않는 것도 재확인 (Vercel doesn't match any…

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯

 Test Files  1 failed (1)
      Tests  2 failed | 2 passed (4)
   Start at  01:33:32
   Duration  630ms
```

---

## 3. 정상 상태 Vitest 실행 결과 (All Pass)

```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/vercelConfig.test.ts (4 tests) 13ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  01:33:42
   Duration  611ms
```

---

## 4. `npm run build` 마지막 3줄

```text
[build-i18n-shells] Generated static shell for ja -> dist\public\ja\index.html
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
```

---

## 5. 변경 파일 목록 (`owns` 대조)

| 파일 | `owns` 일치 | 설명 |
| :--- | :---: | :--- |
| `customer-home/vercel.json` | ✅ | `api/cron/aggregate-daily.ts` 항목 삭제 |
| `customer-home/server/vercelConfig.test.ts` | ✅ | functions 패턴 실제 파일 매칭 및 crons 부재 단언 가드 테스트 (52줄, < 200줄) |
| `_prod_batches/HOTFIX3/REPORT.md` | ✅ | 본 보고서 작성 |
