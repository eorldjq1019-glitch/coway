# 고객 포털 페이지 자동 갱신 (관리자 상태 변경이 새로고침 없이 반영)

## 배경
`client/src/pages/CustomerPortal.tsx`가 `trpc.consultations.portal.get.useQuery`로
한 번만 조회하고 끝나서, 관리자가 상담 상태를 바꿔도 고객이 페이지를
새로고침하기 전까진 반영이 안 된다.

**방식 결정**: 진짜 실시간 구독(Firestore `onSnapshot`)은 로그인 안 한
고객이 보는 공개 페이지에서 Firestore 보안 규칙을 직접 열어야 해서 보안
부담이 크다. 대신 기존 tRPC 쿼리에 짧은 주기 자동 재조회(polling)를 걸어서
같은 효과(화면이 알아서 최신 상태로 바뀜)를 훨씬 안전하게 낸다 — 서버
API(tRPC)를 그대로 거치므로 새로운 보안 노출이 없다.

## 작업 (`client/src/pages/CustomerPortal.tsx`)

14번째 줄
```ts
const request = trpc.consultations.portal.get.useQuery(input, { enabled: Boolean(token), retry: false });
```
을 아래로 교체:
```ts
const request = trpc.consultations.portal.get.useQuery(input, {
  enabled: Boolean(token),
  retry: false,
  refetchInterval: 15_000,
  refetchIntervalInBackground: false,
});
```
(15초마다 자동 재조회 — 브라우저 탭이 백그라운드일 땐 멈춰서 불필요한
서버 부하를 줄임. `assertRateLimit`이 이미 `portal-view`에 분당 30회
제한을 걸어두고 있으므로(`server/routers/consultations.ts` 140번째 줄
근처) 15초 간격이면 분당 4회로 여유 있게 안전함 — 더 짧게 잡지 말 것.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 포털 페이지를 열어둔 채로 15초 이상 기다렸을 때
  네트워크 탭에 자동 재조회 요청이 찍히는지, (2) 관리자 쪽에서 그 상담의
  상태/희망 시간을 바꾼 뒤 포털 페이지가 새로고침 없이 자동으로 최신
  내용을 보여주는지(최대 15초 내 반영), (3) 탭을 백그라운드로 보냈을 때
  불필요한 요청이 안 나가는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
