# Redis rate limit 마무리 (패키지는 이미 설치됨, 코드만 미완료)

## 배경
이전 시도에서 `@upstash/ratelimit`/`@upstash/redis` 패키지 설치까지만 되고
`server/rateLimit.ts` 자체는 아직 예전 인메모리 전용 코드 그대로다. 같은 작업이
customer-home에서는 완료·검증됐으니 **그 구현을 그대로 참고해서 이식**한다:
`C:\Users\cs376\안티그래비티\코웨이\customer-home\server\rateLimit.ts` 파일을
읽고, prefix만 `"customer-home:ratelimit"` → `"partners-recruiting:ratelimit"`로
바꿔서 이 앱의 `server/rateLimit.ts`에 그대로 적용할 것.

## 작업
1. `server/rateLimit.ts`를 customer-home 버전과 동일한 구조로 교체(Redis
   설정 있으면 Upstash 슬라이딩 윈도우, 없으면 기존 인메모리 Map 폴백).
   `assertRateLimit`은 async로 바뀐다.
2. `grep -rn "assertRateLimit" server/routers.ts`로 호출부를 전부 찾아서
   `await` 빠짐없이 붙일 것 — 하나라도 누락하면 안 됨.
3. `server/rateLimit.test.ts`가 있다면 인메모리 폴백 경로로 계속 통과하는지 확인.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- Redis 환경변수 없는 현재 상태에서 기존과 완전히 동일하게 동작(회귀 없음)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
