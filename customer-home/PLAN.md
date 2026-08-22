# 파트너스 승인/거절/코드 비활성화에 감사 로그 적용

## 배경
`server/db/admin.ts`의 `createAuditLog(input: InsertAuditLog)`와 `adminAuditLog`
컬렉션 인프라는 이미 존재하고, `server/routers.ts`의 `admin.setUserRole`(374줄
근처)과 `systemConfigs.save`(417줄 근처)에는 이미 적용돼 있다. 하지만 같은 파일의
`partnerAdmin.approvePartner`(460줄 근처), `partnerAdmin.rejectPartner`(463줄
근처), `partnerAdmin.setReferralCodeEnabled`(473줄 근처) — 이 3개 민감한
super_admin 전용 액션에는 감사 로그가 없다. 기존 패턴 그대로 적용한다
(새 로깅 시스템을 만들지 말 것).

## 작업
`server/routers.ts`에서 아래 3개 핸들러에 `createAuditLog` 호출 추가
(`setUserRole` 핸들러의 패턴을 그대로 따를 것 — `ctx.user?.openId ?? "firebase-admin"`을
actorId로, `ctx.user?.email ?? null`을 actorEmail로 사용):

1. `approvePartner`: `action: "partner.approve"`, `entityType: "consultation"`,
   `entityId: input.consultationId`, `afterJson: { approved: true }`.
2. `rejectPartner`: `action: "partner.reject"`, `entityType: "consultation"`,
   `entityId: input.consultationId`, `afterJson: { rejected: true }`.
3. `setReferralCodeEnabled`: `action: "referral_code.set_enabled"`,
   `entityType: "referral_code"`, `entityId: input.id`,
   `afterJson: { enabled: input.enabled }`.

세 핸들러 모두 지금은 `({ input })`만 받고 `ctx`를 안 쓰므로, `ctx`를 추가로
받도록 시그니처를 `({ input, ctx })`로 바꿔야 한다.

`createAuditLog`는 이미 만들어진 함수이므로 새 필드나 새 컬렉션을 추가하지 말고
기존 `InsertAuditLog` 타입 그대로 쓸 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 기존 `admin.setUserRole`/`systemConfigs.save`의 감사 로그 동작에 회귀 없는지 확인
- Git 상태 확인 후 커밋(**push는 하지 말 것** — push는 별도 프로세스가 동시에
  진행 중이니 이 작업에서는 로컬 커밋까지만)
