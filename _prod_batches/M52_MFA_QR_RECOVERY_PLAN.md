---
intent: 관리자 MFA 등록에 QR 코드를 추가하고(사장님 2026-09-05 "QR코드도 넣어줘"), 인증기 분실 시 복구 절차를 UI로 완성한다(백업코드 → super_admin 리셋 → 상호 복구) — FIX2 다음, push 전
risk: medium
owns:
  - customer-home/package.json
  - customer-home/package-lock.json
  - customer-home/server/routers/securityMfa.ts
  - customer-home/server/db/userMfa.ts
  - customer-home/server/mfa.router.test.ts
  - customer-home/client/src/components/admin/{MfaSetup,MfaChallenge,MfaRecoveryPanel}.tsx
  - customer-home/client/src/components/admin/*.test.tsx
  - customer-home/client/src/pages/{AdminAuth,AdminStaffApprovals}.tsx
  - customer-home/client/src/locales/*.json
  - _prod_batches/M52/**
verify: cd customer-home && node scripts/check-artifacts.mjs M52 && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# M52 — MFA QR 코드 + 분실 복구 UI (FIX2 다음, N2 push 전)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 8개 로케일 실번역. 375px 기준. 커밋 제목 `M52: MFA QR 등록 + 분실 복구 UI`. **금지·허용 짝**: 새 npm 의존성 금지 — **단 `qrcode`(SVG 생성, 서버 사이드) 1개 허용**(클라이언트 번들에 넣지 않고 서버에서 `otpauth://` URL → SVG 문자열을 만들어 `enroll.start` 응답에 포함). 시크릿·QR은 등록 응답 **1회**에만 포함하고 로그·감사로그에 남기지 않는다.

## 사실(클로드 확인 2026-09-05)
- `securityMfa.enroll.start`가 `secret`·`otpauthUrl`·백업코드 8개를 반환하고 `MfaSetup.tsx`는 **텍스트 시크릿 수동 입력**만 안내한다(QR 없음).
- `securityMfa.disable`(super_admin이 **다른** 관리자만, 사유 5자 이상, 감사로그 `mfa_reset`)이 이미 있다 — 복구의 서버 근거. 단 관리자 화면에서 이 절차를 누르는 UI가 없다.
- 백업코드는 등록 시 1회 표시(`MfaSetup` backup 단계), 사용 시 `mfa_backup_used` 감사로그 + 잔여 개수 반환(FIX-A).

## 복구 정책(클로드 확정 — 사장님 질문 "개발자가 풀어주는 방식?"에 대한 답)
1. **1차: 백업코드** — 로그인 챌린지 화면에 "인증 앱을 쓸 수 없나요? 백업코드 입력" 링크(이미 `MfaChallenge`에 백업코드 모드 있음 → 문구·진입만 정리).
2. **2차: super_admin 리셋** — 관리자 → 직원 권한 승인 화면(`AdminStaffApprovals`)의 각 관리자 행에 "MFA 초기화" 버튼(super_admin에게만 보임). 사유 입력(5자 이상) → `securityMfa.disable` 호출 → 대상자는 다음 로그인에서 재등록. 감사로그 `mfa_reset`에 실행자·대상·사유. **개발자 계정도 super_admin이면 같은 버튼으로 사장님을 복구할 수 있고, 반대도 가능** — "개발자가 풀어준다"를 별도 백도어가 아니라 **이 UI + 감사로그**로 한다.
3. **상호 복구 전제**: super_admin은 **최소 2명**(사장님 + 개발자). 본인 리셋은 서버가 거부(기존 동작 유지). 시스템에 super_admin이 1명뿐이면 `AdminStaffApprovals` 상단에 경고 배너 "super_admin이 1명입니다. 분실 시 복구할 수 없으니 1명 더 지정하세요."
4. **최후 수단(코드 아님, REPORT에 절차만)**: 둘 다 분실 시 개발자가 Firebase 콘솔에서 해당 `users/{uid}` 문서의 `mfa` 필드를 삭제 → 재등록. 이 절차를 `_prod_batches/M52/RECOVERY.md`에 스크린샷 없이 단계로 적는다(비밀값 없음).
5. 시크릿·백업코드를 문자·이메일로 보내는 기능은 만들지 않는다.

## 할 일
1. `securityMfa.enroll.start`: `qrSvg`(`qrcode.toString(otpauthUrl, { type: "svg", margin: 1 })`) 추가. 응답 크기 ≤ 8KB. `otpauthUrl`의 issuer는 "Coway 대리점 관리자", label은 관리자 이메일.
2. `MfaSetup.tsx`: 1단계에 QR(`<div dangerouslySetInnerHTML>` 금지 → SVG 문자열을 `data:image/svg+xml;utf8,` `<img>`로) + 아래에 "QR을 못 찍으면 키 직접 입력" 접이식으로 텍스트 시크릿. 2단계 6자리 확인, 3단계 백업코드 8개 + "복사"·"다운로드(.txt)" 버튼 + "저장했습니다" 체크 후에만 완료 버튼 활성.
3. `MfaChallenge.tsx`: 하단 "인증 앱을 쓸 수 없나요? 백업코드로 로그인" 토글 + 백업코드 잔여가 2개 이하면 로그인 후 배너 "백업코드가 N개 남았습니다. 재발급하세요" → `securityMfa.regenerateBackupCodes`(현재 TOTP 검증 후 8개 재발급, 감사로그 `mfa_backup_regenerated`) 신설.
4. `MfaRecoveryPanel.tsx`: `AdminStaffApprovals`의 관리자 행에 super_admin 전용 "MFA 초기화" 버튼 → 사유 입력 다이얼로그 → `securityMfa.disable`. super_admin 수 경고 배너(3항).
5. 테스트: `mfa.router.test.ts`에 (a) `enroll.start` 응답에 `qrSvg`가 `<svg`로 시작하고 감사로그·콘솔에 시크릿 문자열이 없음 (b) `regenerateBackupCodes`는 현재 TOTP 없으면 거부, 성공 시 이전 코드 무효 (c) `disable` 본인 거부 유지. `MfaSetup.test.tsx`: QR `<img>` src가 `data:image/svg+xml`로 시작, 저장 체크 전 완료 버튼 disabled. `MfaRecoveryPanel.test.tsx`: manager에게는 버튼 미노출, super_admin 1명이면 배너.
6. 8개 로케일 `mfa.qr*`·`mfa.recovery*` 키 실번역.
