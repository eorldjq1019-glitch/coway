# 파트너스 히어로 수익 수치를 관리자 설정에서 편집 가능하게

## 배경
`client/src/constants/earnings.ts`의 `PLACEHOLDER_TOP_EARNING` 등은 지금 하드코딩된
플레이스홀더 문자열이라 실제 수치를 정하면 코드를 수정하고 재배포해야 반영된다.
이미 `kakaoChannelUrl`이 정확히 이 패턴(운영 설정 → systemConfig 저장 → 공개 페이지에서
읽기)으로 구현돼 있으니, 그대로 따라서 확장한다. **새 추상화나 별도 테이블 만들지 말고
기존 `getSetting`/`upsertSetting` key-value 패턴 그대로 재사용할 것.**

## 참고할 기존 패턴 (그대로 모방)
- `server/routers.ts:63` — `config: publicProcedure.query(...)`가 `getSetting("kakaoChannelUrl")` 반환
- `server/routers.ts:122` — `settings: adminProcedure.query(...)`가 관리자 설정 조회
- `server/routers.ts:123` — `updateSettings: adminProcedure.input(z.object({...})).mutation(...)`가
  `upsertSetting`으로 저장
- `client/src/pages/admin/AdminSettings.tsx`의 `SettingsContent` — `useState` + `useEffect`로
  값 동기화, input에 바인딩, 저장 버튼에서 `save.mutate(...)` 호출
- `client/src/pages/Home.tsx`가 `trpc.public.config.useQuery()`로 `config.data?.kakaoChannelUrl` 읽음

## 작업 내용

### 1. 서버 (`server/routers.ts`)
- `public.config` 쿼리에 3개 필드 추가: `heroTopEarning`, `heroAvgEarning`,
  `heroOfficeWorkerAvg` — 각각 `getSetting("heroTopEarning")` 등으로 조회하되, 값이
  비어있으면(`""`) 아래 플레이스홀더로 폴백:
  - heroTopEarning 빈 값이면 `"000,000"`
  - heroAvgEarning 빈 값이면 `"00,000"`
  - heroOfficeWorkerAvg 빈 값이면 `"00만원"`
- `admin.settings` 쿼리에도 같은 3개 필드 추가 (폴백 없이 원본값 그대로, 빈 문자열이면
  입력창이 비어있는 게 맞음)
- `admin.updateSettings`의 zod input 스키마에 3개 필드 추가
  (`heroTopEarning: z.string().trim().default("")` 형태, 특별한 포맷 검증 불필요 —
  운영자가 자유 텍스트로 입력, 콤마/원 단위 등은 문구에 그대로 들어감)
  `mutation` 본문의 `Promise.all([...])`에 `upsertSetting("heroTopEarning", input.heroTopEarning)`
  등 3줄 추가

### 2. 관리자 UI (`client/src/pages/admin/AdminSettings.tsx`)
- 기존 "상담 채널·메시지 제공자" 섹션과 같은 스타일로 새 섹션 "히어로 수익 수치" 추가
  (또는 같은 섹션에 필드만 추가해도 됨, 기존 UI 톤 유지)
- 3개 input 필드: "최고 수익 (예: 249,694)", "월 평균 수익 (예: 18,819)",
  "직장인 평균 (예: 95만원)" — placeholder 텍스트로 입력 형식 예시를 보여줄 것
  (숫자만 입력받게 강제하지 말 것 — "249,694"처럼 콤마 포함 자유 텍스트로 저장)
- `useState`/`useEffect`로 `settings.data`에서 동기화, 저장 버튼은 기존 저장 버튼에
  같이 묶어도 되고 별도 버튼이어도 됨 — 기존 `save.mutate({...})` 호출부에 3개 필드 추가

### 3. 클라이언트 소비 측 (`client/src/components/HomeHeroSwiper.tsx`,
   `client/src/constants/earnings.ts`, `client/src/pages/Home.tsx`)
- `earnings.ts`의 `HERO_STAT_LINES`는 정적 상수라 관리자 값을 못 받는다 — 이 부분을
  함수로 바꿔서 `public.config`에서 받은 값을 인자로 받게 리팩터링
  (예: `export function buildHeroStatLines(config: { heroTopEarning: string; heroAvgEarning: string; heroOfficeWorkerAvg: string })`)
- `HomeHeroSwiper` 컴포넌트가 `trpc.public.config.useQuery()` 결과를 props로 받거나 직접
  호출해서, slide1/slide2의 `statLine`을 `buildHeroStatLines(config)`로 계산
  (Home.tsx가 이미 `public.config`를 쓰고 있다면 그 쿼리 결과를 그대로 prop으로 내려주는 게
  중복 쿼리 없이 깔끔함 — Home.tsx 확인 후 적절한 쪽으로 연결)
- `PLACEHOLDER_TOP_EARNING` 등 상수는 서버 쪽 기본값과 동일한 값으로 클라이언트
  로딩 중(쿼리 미완료 시) 폴백용으로만 남겨둘 것 (완전히 삭제하지 말 것 — 로딩 중 빈 텍스트
  방지용)

## 검증
- `npx tsc --noEmit` / `npm run build` 0 에러
- 관리자 설정 페이지에서 값 입력 후 저장 → 홈페이지 새로고침 시 히어로 슬라이드 문구에
  반영되는지 로컬에서 확인 (Firestore/DB 연결 없이도 빈 값 폴백이 정상 동작하는지 최소 확인)
- 기존 `kakaoChannelUrl` 저장/조회 로직을 건드리거나 깨뜨리지 않았는지 diff로 재확인
