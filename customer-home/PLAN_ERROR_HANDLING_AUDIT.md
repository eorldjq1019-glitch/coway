# 에러 처리 전체 점검 — 상담 신청 제출 무응답 실패 등

## 배경 (감사 결과)
`useMutation` 호출 대비 `onError` 처리 여부를 전수 조사한 결과, 가장
심각한 것은 `client/src/hooks/useHomeDialogs.ts` 74~80번째 줄의
```ts
const createConsultation = trpc.consultations.create.useMutation({
  onSuccess: (data) => { ... },
});
```
— **`onError`가 아예 없다.** 이건 이 앱 전체에서 가장 중요한 전환
지점(상담 신청 제출)인데, 네트워크 오류·요청 제한(rate limit)·서버 검증
실패 등으로 뮤테이션이 실패하면 사용자는 버튼이 그냥 멈추거나 아무 반응이
없는 것처럼 느낀다 — 왜 안 되는지 전혀 알 수 없다.

같은 파일 81번째 줄 `createShortLink`(플랜 공유 링크 생성)도 `onError`가
없다. `client/src/pages/Home.tsx`의 `recordMarkerClick`(마커 클릭
애널리틱스)은 실패해도 사용자 경험에 영향 없는 배경 로깅이라 우선순위
낮음 — 이번 작업 범위에서 제외.

`client/src/_core/hooks/useAuth.ts`도 뮤테이션에 `onError`가 없어서
관리자 로그인 실패 시 피드백이 약할 수 있음 — 함께 점검.

## 작업

### 1. `client/src/hooks/useHomeDialogs.ts` (최우선)
파일 상단에 `import { toast } from "sonner";` 추가(없으면).
`createConsultation` 선언을 아래로 교체:
```ts
const createConsultation = trpc.consultations.create.useMutation({
  onSuccess: (data) => {
    setPortalToken(data.portalToken);
    setConsultSent(true);
    setIdempotencyKey(crypto.randomUUID());
  },
  onError: (error) => {
    toast.error(error.message || "상담 신청에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  },
});
```
`createShortLink` 선언(81번째 줄)을 아래로 교체:
```ts
const createShortLink = trpc.sharePlan.create.useMutation({
  onError: (error) => {
    toast.error(error.message || "공유 링크 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  },
});
```

### 2. `client/src/_core/hooks/useAuth.ts`
해당 파일의 `useMutation` 호출(로그인/인증 관련)을 찾아서 `onError`가
없으면, 이미 `toast`를 쓰고 있다면 같은 패턴으로, 안 쓰고 있다면 기존
`AdminAuth.tsx`가 이미 `status`/`error` state로 에러를 표시하는 방식을
따라(해당 컴포넌트의 `submit` 함수에서 이미 try/catch로 에러를 잡고
있는지 먼저 확인 — 이미 처리 중이면 `useAuth.ts` 자체는 그대로 두고
컴포넌트 쪽 처리로 충분한지만 확인하고 넘어갈 것, 중복으로 손대지 말 것).

### 3. 관리자 페이지 뮤테이션 에러 처리 보완 (아래 8개 파일, 기계적 점검)
`client/src/pages/AdminGrowthStudio.tsx`,
`client/src/pages/AdminOperationsMonitor.tsx`,
`client/src/pages/AdminPartnerAnalytics.tsx`,
`client/src/pages/AdminTagManager.tsx`,
`client/src/components/admin/AdminKanbanCRM.tsx`,
`client/src/components/admin/AdminProductImageUpload.tsx`,
`client/src/components/admin/AdminPartnerCareerSection.tsx`,
`client/src/components/admin/AdminPartnerHeroSection.tsx`

각 파일에서 `.useMutation({` 호출을 찾아서 `onError`가 없는 것에만
아래 패턴을 추가할 것(이미 `onError`가 있는 뮤테이션은 손대지 말 것):
```ts
onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요."),
```
(`sonner`의 `toast`가 이미 import돼 있으면 그대로 쓰고, 없으면
`import { toast } from "sonner";` 추가. 이미 자체적으로 다른 방식의
에러 UI(예: 폼 안 에러 텍스트, `console.error` + 별도 상태)로 처리하고
있는 뮤테이션이 있다면 그건 건드리지 말 것 — 목표는 "완전히 무반응인
실패"를 없애는 것이지 기존에 이미 있는 에러 처리 방식을 통일하는 게
아님.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 상담 신청 폼을 네트워크 탭에서 강제로 실패시키거나
  (요청 차단) 서버를 잠깐 내려서 제출해보고, 붉은 토스트 메시지가 뜨는지
  확인 — 이번 감사의 핵심 확인 사항
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
