# 파트너스 신청 승인 + 추천인 코드 자동발급

## 배경
지금 이 앱의 상담 신청(`consultations` 컬렉션, Apply.tsx → `consultations.create`)이 곧
"파트너스 지원"이다. 관리자가 신청을 검토해서 허가/거절할 수 있게 하고, 허가 시 추천인
코드를 자동 발급한다. 이 코드를 고객이 customer-home에서 상품 상담 신청할 때 입력하면
그 파트너스의 실적으로 잡힌다(customer-home 쪽 별도 작업, 이 앱과는 Firestore
`referralCodes`/`referralUsages` 컬렉션을 공유해서 연결됨 — 두 앱이 같은 Firebase
프로젝트 coway-8b64e를 씀).

`referralCodes` 컬렉션은 이미 있음(`code`, `label`, `ownerName`, `enabled`) — 지금은
관리자가 수동으로만 만들 수 있는데(`createReferralCode`), 이번에 승인 시 자동 발급 경로를
추가하는 것.

## 작업 내용

### 1. Firestore 스키마 확장
- `consultations` 문서에 필드 2개 추가: `partnerApprovalStatus: "pending" | "approved" | "rejected"`
  (기본값 `"pending"`, `server/db/core.ts`의 `createConsultation`에서 생성 시 항상 세팅),
  `issuedReferralCode: string | null` (승인 시 채워짐, 기본 null).
- 새 컬렉션 `referralUsages`: `{ id, referralCode: string, consultationId: string,
  customerName: string, monthlyTotal: number, productIds: string[], createdAt: Date }`.
  이건 **customer-home이 쓰는 컬렉션**이라 이 앱에서는 스키마 정의(타입)와 **읽기 함수만**
  만들면 됨 (쓰기는 이 앱 스코프 아님).

### 2. `server/db/core.ts` 함수 추가
- `approveConsultationAsPartner(consultationId: string): Promise<{ code: string }>`:
  1) 고유한 코드 생성 — `CW` + 6자리 랜덤 영숫자 대문자(예: `CW7K2M9X`), `referralCodes`
     컬렉션에 해당 code로 이미 존재하는지 확인하고 충돌하면 재생성(최대 5회 재시도)
  2) `referralCodes` 컬렉션에 문서 생성: `{ code, label: consultation.name, ownerName:
     consultation.name, ownerConsultationId: consultationId, enabled: true, createdAt }`
  3) 대상 `consultations` 문서를 `{ partnerApprovalStatus: "approved", issuedReferralCode: code }`로 업데이트
  4) 반환값 `{ code }`
- `rejectConsultationAsPartner(consultationId: string): Promise<void>`: 대상 문서를
  `{ partnerApprovalStatus: "rejected" }`로만 업데이트, 코드 발급 없음.
- `listReferralUsages(referralCode?: string): Promise<ReferralUsage[]>`: `referralUsages`
  컬렉션 조회(전체 또는 특정 코드만), createdAt 내림차순. 이 컬렉션이 비어있어도(아직
  customer-home 쪽 작업 전이라) 에러 없이 빈 배열 반환해야 함.

### 3. `server/routers.ts`
- `admin.approvePartner`: `firebaseAdminProcedure`(또는 이 앱의 기존 관리자 게이트,
  routers.ts에서 이미 쓰는 미들웨어 그대로), input `z.object({ consultationId: z.string().min(1) })`,
  `approveConsultationAsPartner` 호출 후 `{ code }` 반환. 기존 다른 mutation들처럼 감사
  로그/이벤트 기록 패턴이 있으면 동일하게 따라갈 것(`consultationEvents`에 이벤트 남기는
  기존 패턴이 있으면 재사용).
- `admin.rejectPartner`: 동일 게이트, input 동일, `rejectConsultationAsPartner` 호출.
- `admin.referralPerformance`: 관리자 게이트, input `z.object({ code: z.string().optional() })`,
  `listReferralUsages`를 코드별로 그룹핑해서 반환(코드, 소유자명, 사용 건수, 최근 사용
  목록). 그룹핑 로직은 여기 라우터 레벨에서 간단히 처리(새 추상화 만들지 말 것).

### 4. 관리자 UI (`client/src/pages/admin/AdminLeads.tsx`)
- 리드 상세 패널에 `partnerApprovalStatus`가 `"pending"`인 경우 "파트너스 허가" /
  "거절" 버튼 2개 추가. 허가 누르면 `admin.approvePartner.mutate(...)` 호출 후 발급된
  코드를 토스트/화면에 바로 보여줄 것(복사 버튼 포함하면 좋음, 없어도 무방 — 과설계 금지).
  이미 `approved`/`rejected`면 버튼 대신 상태 뱃지(+발급된 코드, approved인 경우)만 표시.

### 5. 신규 페이지: `client/src/pages/admin/AdminReferralPerformance.tsx` (+ 라우트/네비)
- `admin.referralPerformance` 쿼리로 코드별 실적 테이블: 코드, 소유자명, 사용 건수, 합산
  월 렌탈료 추정치(`monthlyTotal` 합), 최근 사용 3~5건 미리보기.
- 기존 다른 admin 페이지들의 레이아웃/CSS 톤 그대로 따라할 것.
- 네비게이션에 "파트너스 실적" 메뉴 항목 추가 (다른 `/admin/*` 라우트 등록 패턴과 동일하게).
- **주의**: `referralUsages` 컬렉션은 customer-home이 아직 안 만든 시점에 이 작업을 먼저
  할 수도 있으니, 빈 데이터(0건)일 때 "아직 실적이 없습니다" 같은 빈 상태 화면을 반드시
  넣을 것 — 에러 화면이 뜨면 안 됨.

## 검증
- `npx tsc --noEmit` / `npm run build` 0 에러
- 코드 생성 충돌 처리(재시도 로직)가 실제로 동작하는지 로컬에서 확인 가능하면 확인
- 기존 CRM 리드 관리 기능(상태 변경, 메모, 배정 등)이 이번 필드 추가로 안 깨졌는지 확인
