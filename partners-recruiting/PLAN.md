# 공개 엔드포인트 Rate Limiting 추가

## 배경
customer-home은 `server/rateLimit.ts`(in-memory sliding-window `assertRateLimit`
함수)를 만들어서 상담 신청, 마커 클릭 등 공개 엔드포인트에 이미 적용 중이다.
partners-recruiting은 같은 종류의 공개 엔드포인트(상담 신청, 트래킹)가 있는데
rate limit이 전혀 없어서 스팸/남용에 노출돼 있다. customer-home 것을 그대로
이식한다 (새로 설계하지 말 것).

## 참고 원본
`C:\Users\cs376\안티그래비티\코웨이\customer-home\server\rateLimit.ts` 파일을
읽고 그대로(또는 거의 그대로) 이 앱에 복사해서 쓸 것. 테스트 파일
(`customer-home/server/rateLimit.test.ts`)도 있으니 참고해서 이 앱에도
동일하게 작성.

## 작업
1. 신규 `server/rateLimit.ts` — customer-home 버전을 그대로 이식.
2. `server/routers.ts`의 `public` 라우터에 적용:
   - `consultations.create`(실제 프로시저 이름은 파일에서 확인 — `apply` 또는
     유사한 이름일 수 있음): IP 기준 `assertRateLimit(`consultation:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 })`
     (customer-home과 동일한 임계값 사용).
   - `public.track`: `assertRateLimit(`track:${ip}`, { maxRequests: 60, windowMs: 60 * 1000 })`.
   - IP는 기존 코드에서 `ctx.req`로부터 어떻게 뽑는지 customer-home 패턴 참고
     (예: `req.headers["x-forwarded-for"]` 또는 `req.ip`).
3. `server/rateLimit.test.ts` 신규 — customer-home 테스트 그대로 이식.

## 검증
- `npx tsc --noEmit`, `npm run build`, `npx vitest run` 통과
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
