# 상담 신청에 추천인 코드 입력 + 파트너스 실적 반영

## 배경
partners-recruiting 앱에서 파트너스 신청이 승인되면 추천인 코드가 발급된다(`referralCodes`
컬렉션, 이미 존재하는 Firestore 컬렉션 — 두 앱이 같은 Firebase 프로젝트 coway-8b64e를 공유).
이 앱(customer-home)에서 고객이 상담을 신청할 때 그 코드를 입력하면, partners-recruiting이
읽는 `referralUsages` 컬렉션에 사용 기록을 남겨서 해당 파트너스의 실적으로 잡히게 한다.
**코드 검증/실적 기록은 상담 신청 제출 즉시 일어난다** (계약 확정을 기다리지 않음 — 사용자
확정 사항).

## 작업 내용

### 1. Firestore: 새 컬렉션 `referralUsages` (이 앱이 씀)
문서 구조: `{ id, referralCode: string, consultationId: string, customerName: string,
monthlyTotal: number, productIds: string[], createdAt: Date }`.
partners-recruiting이 이 컬렉션 이름/구조를 그대로 읽으므로 **필드명을 절대 바꾸지 말 것**.

### 2. `server/db/crm.ts` (또는 적절한 기존 db 모듈) — 함수 추가
- `validateReferralCode(code: string): Promise<{ valid: boolean; ownerName?: string }>`:
  `referralCodes` 컬렉션에서 `code`로 조회, `enabled === true`인 문서가 있으면
  `{ valid: true, ownerName }`, 없으면 `{ valid: false }`. (이 컬렉션은 partners-recruiting이
  쓰지만 같은 Firestore 프로젝트라 이 앱에서도 직접 `firestore.collection("referralCodes")`로
  읽을 수 있음 — 새 접근 방식 만들지 말고 기존 `firestore` 클라이언트 그대로 사용)
- `recordReferralUsage(input: { referralCode: string; consultationId: string;
  customerName: string; monthlyTotal: number; productIds: string[] }): Promise<void>`:
  `referralUsages` 컬렉션에 문서 추가.

### 3. `server/routers.ts` — `consultations.create` 뮤테이션 확장
- input 스키마에 `referralCode: z.string().trim().max(32).optional()` 추가.
- 기존 상담 신청 생성 로직(`createConsultationRequest` 호출) 뒤에, `input.referralCode`가
  있으면:
  1. `validateReferralCode`로 검증
  2. 유효하면 `recordReferralUsage`로 기록 (referralCode, 방금 생성된 consultationId,
     input.name, input.planJson.monthlyTotal, input.planJson.productIds)
  3. **유효하지 않아도 상담 신청 자체는 그대로 성공시킬 것** — 코드 오타 때문에 정상
     상담 신청이 막히면 안 됨. 그냥 실적 기록만 안 남기고 조용히 넘어갈 것(에러를 던지지
     말 것).
- 생성된 `consultations` 문서에도 어떤 추천인 코드로 들어왔는지 남기고 싶으면
  `sourceToken`이나 별도 필드에 남겨도 되지만, 이번 스코프는 `referralUsages` 컬렉션
  기록까지만 — consultationRequests 스키마 자체를 더 확장하지 말 것(과설계 금지).

### 4. 클라이언트: 추천인 코드 입력 필드
파일: `client/src/components/home/ConsultDialog.tsx` (상담 신청 폼)
- 기존 폼 필드들과 같은 스타일로 "추천인 코드 (선택)" 텍스트 입력 하나 추가. 필수 아님 —
  비워도 제출 가능.
- 제출 시 `trpc.consultations.create.mutate({ ..., referralCode: value || undefined })`처럼
  기존 mutate 호출에 필드만 얹을 것 (폼 검증 로직 등 나머지는 그대로 안 건드림).
- 성공 메시지/토스트 문구 자체를 바꿀 필요는 없음 (코드 유효/무효 여부를 고객에게 굳이
  알리지 않아도 됨 — 실패해도 조용히 넘어가는 설계이므로).

## 검증
- `npx tsc --noEmit` / `npm run build` 0 에러
- 유효한 코드 / 무효한 코드 / 코드 없이 제출 3가지 케이스 모두 상담 신청 자체는
  성공하는지 로직으로 확인 (무효/없음일 때 `referralUsages`에 기록 안 남는 것도 확인)
- 기존 상담 신청 플로우(성공 다이얼로그, 포털 토큰 발급 등)가 이번 변경으로 안 깨졌는지 확인
