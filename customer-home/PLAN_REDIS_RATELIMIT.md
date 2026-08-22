# Rate Limit을 Redis(Upstash) 지원 + 인메모리 폴백으로 전환 — customer-home

## 배경
현재 `server/rateLimit.ts`는 인메모리 Map 기반이라, Vercel 서버리스가 여러
인스턴스로 스케일되면 인스턴스별로 카운터가 따로 놀아서 rate limit이 사실상
무력화된다. 지금 당장 Upstash Redis 계정을 만들 수는 없으니, **계정 없이도
지금처럼 정상 동작하고, 나중에 환경변수 2개만 넣으면 자동으로 Redis 기반으로
전환되는 구조**로 만든다.

**주의**: `PLAN_SENTRY.md`(에러 모니터링)와 `PLAN_FIRESTORE_BACKUP.md`(백업
스크립트)가 이 디렉토리에서 동시에 진행 중이다. 이 작업이 읽어야 할 계획
파일은 **이 파일(`PLAN_REDIS_RATELIMIT.md`)** 자체이며, 아래 명시한 파일 외에는
건드리지 말 것.

## 작업
1. `@upstash/redis`, `@upstash/ratelimit` 패키지를 devDependencies가 아닌
   일반 dependencies로 `package.json`에 추가하고 `pnpm install`로 lockfile 갱신
   (프로덕션에서 실제로 쓰일 수 있으니 devDependencies 금지).
2. `server/rateLimit.ts` 수정:
   - 모듈 로드 시 `process.env.UPSTASH_REDIS_REST_URL`과
     `process.env.UPSTASH_REDIS_REST_TOKEN`이 둘 다 있으면 `@upstash/ratelimit`의
     슬라이딩 윈도우 리미터를 초기화해서 사용.
   - 둘 중 하나라도 없으면 기존 인메모리 Map 로직을 그대로 폴백으로 사용
     (기존 로직을 삭제하지 말고 그대로 둘 것 — 계정 없는 개발 환경에서도 항상
     동작해야 함).
   - `assertRateLimit`의 함수 시그니처(호출부 — `routers.ts`의 여러 곳에서
     `assertRateLimit(key, options)` 형태로 호출 중)는 절대 바꾸지 말 것.
     내부 구현만 Redis 유무에 따라 분기.
   - Redis 경로는 async가 될 수밖에 없으므로, `assertRateLimit`을 async 함수로
     바꿔야 한다면 호출부(`routers.ts`) 전체에서 `await`를 붙이는 작업까지
     포함할 것 — 일부만 고치고 누락하면 안 됨. 변경 전 `grep -rn "assertRateLimit"
     server/routers.ts`로 호출부를 전부 확인하고 빠짐없이 수정할 것.
3. `.env.example`에 `UPSTASH_REDIS_REST_URL=`, `UPSTASH_REDIS_REST_TOKEN=`
   (값은 비워둠) 주석과 함께 추가: `# 선택: 설정 시 서버리스 다중 인스턴스에서도
   정확한 rate limit 적용(미설정 시 인메모리 폴백)`.
4. `server/rateLimit.test.ts` 기존 테스트가 인메모리 폴백 경로로 계속 통과하는지
   확인(Redis 환경변수가 테스트 환경엔 없으므로 자동으로 폴백 타야 함).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- Redis 환경변수 없는 상태(현재 로컬/CI 환경)에서 기존과 동일하게 동작하는지
  확인 — 이게 제일 중요함, 절대 회귀 없어야 함
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
