# M34d — 감사로그 공백 + MFA 면제 제거 검증 보고서

## 1. 깨뜨려서 확인 (Broken-State Verification)

### (1) developer 및 super_admin 권한의 MFA 면제 제거 실측
기존에는 `developer` 및 `super_admin` 역할의 경우 MFA가 활성화(`mfaEnabled: true`)되어 있어도 `mfaVerified` 검사를 면제하고 통과하던 취약점을 제거함.  
MFA 미검증 세션(`mfaEnabled: true, mfaVerified: false`)으로 `managerProcedure` 엔드포인트 호출 시 차단 실측:
```json
{
  "error": {
    "message": "2단계 인증(MFA)이 필요합니다.",
    "code": -32003,
    "data": {
      "code": "FORBIDDEN",
      "httpStatus": 403
    }
  }
}
```

### (2) 프로덕션 환경에서 MFA_ENFORCE="false" 무효화 및 Fail-Closed 기동 실패
프로덕션 모드(`NODE_ENV=production`)에서 악의적이거나 실수로 `MFA_ENFORCE="false"`를 주입하여 기동 시도 시, `validateCoreEnv`가 즉각 프로세스 기동을 차단함:
```text
Error: [CONFIG] Production environment validation failed:
- MFA_ENFORCE cannot be 'false' in production.
```

### (3) 핵심 비즈니스 뮤테이션 감사로그 100% 기록 실측
`partnerSettlementRouter.ts`(정산 close/confirm/markPaid/updateTiers), `pricingRules.ts`(가격표 save/import/applyScheduled, 특가코드 CRUD), `intake.ts`(HQ 단계 변경 `updateHqStage`, 본사 제출 `submitToHq`)의 모든 변경 뮤테이션에 `createAuditLog` 장착 완료 (`server/auditCoverage.test.ts` 3/3 PASS).

---

## 2. common-security.md §10 보안 점검 매트릭스

| 항목 | 점검 기준 | 관련 파일:행 | 판정 | 근거 및 실측 내용 |
| :--- | :--- | :--- | :--- | :--- |
| **§1. 인증·인가** | MFA 권한 면제 전면 철폐 | `customer-home/server/_core/trpc.ts:107-112` | **PASS** | `developer`, `super_admin`을 포함한 전 직군 MFA 미검증 시 403 FORBIDDEN 강제 |
| **§2. DB 접근** | WORM 감사로그 기록 누락 봉쇄 | `customer-home/server/routers/partnerSettlementRouter.ts:33`, `pricingRules.ts:31`, `intake.ts:133` | **PASS** | 정산 마감/지급, 가격표 변경/CSV임포트, 리드 HQ단계 변경 전건 `auditLogs` WORM 기록 |
| **§3. 시크릿·env** | 프로덕션 MFA 무력화 방지 | `customer-home/server/_core/env.ts:128` | **PASS** | `NODE_ENV=production`에서 `MFA_ENFORCE="false"` 기동 즉시 throw |
| **§4. 입력 검증** | PII 제외 상태/금액 필드만 기록 | `customer-home/server/routers/intake.ts:137` | **PASS** | `afterJson`에 고객 개인정보(이름, 전화번호) 배제하고 상태(`stage`)만 기록 |
| **§5. 결제·금전** | 파트너 정산 감사 무결성 | `customer-home/server/routers/partnerSettlementRouter.ts` | **PASS** | 월 마감(`settlement.close`), 확정(`confirm`), 송금(`mark_paid`), 요율(`update_tiers`) 전건 기록 |
| **§6. 남용 방지** | MFA 우회 공격 방어 | `customer-home/server/_core/trpc.ts:108` | **PASS** | 상위 권한자 탈취 공격 시 MFA 검증 단계 우회 불가 |
| **§7. 전송·헤더** | 보안 전송 | `customer-home/server/_core/app.ts` | **N/A** | 본 배치 외 |
| **§8. 의존성** | 감사 테스트 게이트화 | `customer-home/server/auditCoverage.test.ts:1-74` | **PASS** | 뮤테이션 보유 라우터의 감사로그 미기록 자동 감지 테스트 작성 |
| **§9. 로그** | WORM 감사 추적성 | `customer-home/server/db/admin.users.ts:144` | **PASS** | 불변 auditLogs 컬렉션에 actor, action, entityId, afterJson 적재 |

---

## 3. 검증 명령 실행 결과

```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (10개 PASS)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 PASS)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 PASS)
------------------------------------------------------------
📊  검증 결과: 총 18개 게이트 중 18개 통과 / 0개 실패 (소요 시간: 22.13초)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
