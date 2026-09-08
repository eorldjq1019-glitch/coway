---
intent: 2026-09-05 12:20 기준 남은 배치 전부를 한 번의 agy 실행으로 순서대로 끝낸다 — M46b(두 번 건너뛴 검수 잔여) → M50(회사 답변 반영) → PE2a → PE2b → PE2c(파트너스 Portrait 껍데기) → M51(쇼룸 배경 누끼 슬롯, 핀 대체) → M47b(관리자 MFA 등록 실배선·강제 전환)
risk: medium
owns:
  - (각 배치의 owns를 그대로 따른다 — 아래 참조 파일의 해당 절)
verify: (각 배치의 verify를 그대로 따른다. 마지막에 cd customer-home && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build)
attempt: 1
prior_failure:
  - COMBINED_M47_M49 실행에서 agy가 M46b를 두 번 건너뛰고 M47·M48로 갔다(0-2부가 파일 뒤쪽에 있어 순서를 재구성하며 놓친 것으로 보인다). 이번엔 순서를 이 파일 한 곳에만 적고, 각 배치 시작 전 이전 커밋 존재를 확인하게 한다
  - HOTFIX2에서 경로 한정 커밋이 import 대상 파일을 빠뜨려 클린 체크아웃 빌드가 깨졌다 — 각 커밋 전 `git status`에서 그 배치가 새로 만든 파일이 전부 스테이징됐는지 확인한다
open:
  - none
---

# 남은 배치 통합 실행 순서 (2026-09-05)

## 시작 전 확인(agy)
1. `git log --oneline -12`에 `M48:`(ca30f45) 커밋이 있어야 한다. 없으면 중단·보고.
2. 작업 트리에 M49 진행분(`.github/workflows/security.yml`, `.gitleaks.toml`, `.semgrep.yml`, `.husky/`, `customer-home/scripts/harness.mjs` 등)이 **미커밋으로 남아 있으면 M49를 먼저 마무리해 커밋**한다(`COMBINED_M47_M49_PLAN.md` [2부] + 하단 "추가 2026-09-05" 절의 manus-runtime 제거 포함). 이미 `M49:` 커밋이 있으면 건너뛴다.
3. **미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 재해석 금지.** 각 배치는 독립 커밋, 커밋 제목은 `M46b:` `M50:` `PE2a:` `PE2b:` `PE2c:` `M51:` `M47b:`로 시작.
4. 각 커밋 직전 `git status --short`로 그 배치가 새로 만든 파일이 전부 스테이징됐는지 확인(import 대상 누락 금지). 각 배치 끝에 `node customer-home/scripts/check-artifacts.mjs <ID>` exit 0.

## 순서 (이 순서만 유효하다 — 다른 파일의 순서 문구는 무시)
| # | 배치 | 읽을 파일·절 | 커밋 제목 | 완료 조건 |
|---|---|---|---|---|
| 0 | M49 마무리(미커밋이면) | `COMBINED_M47_M49_PLAN.md` [2부] + "추가 2026-09-05" — **verify는 정정판(`check-artifacts M49 && npm run harness`)만, gitleaks npx 실행 금지** | `M49: 보안 CI 자동화 + manus-runtime 제거` | check-artifacts M49, `dist/public/index.html`에 `manus-runtime` 0건 |
| 1 | **M46b** | `COMBINED_M47_M49_PLAN.md` [0-2부] (104~118행) | `M46b: M39~M46 검수 잔여 7건` | check-artifacts M46b, 하네스 exit 0 |
| 2 | **M50** | `COMBINED_M47_M49_PLAN.md` [3부] (119~132행) **+ 하단 "M50 추가 항목"(수수료 관리자 편집 UI·소득 표시 안전장치)** | `M50: 회사 답변 반영` | check-artifacts M50, 8개 로케일 실번역, `grep "공식 판매 파트너"` 0건 |
| 3 | **PE2a** | `PE2_PARTNERS_PORTRAIT_RESKIN_PLAN.md` 전체 읽고 PE2a 절 | `PE2a: 파트너스 Portrait 토큰·폰트·셸` | check-artifacts PE2a |
| 4 | **PE2b** | 같은 파일 PE2b 절 (9·9b·10항 — 렌탈.mp4 히어로+지갑) | `PE2b: 히어로 콜라주 + 지갑 섹션 + 홈 카드화` | check-artifacts PE2b |
| 5 | **PE2c** | 같은 파일 PE2c 절 | `PE2c: 나머지 페이지 + DESIGN.md 교체` | check-artifacts PE2c, partners `index.css` ≤250줄 |
| 6 | **M51** | `M51_SCENE_CUTOUT_SLOTS_PLAN.md` 전체 | `M51: 쇼룸 배경 제품 누끼 슬롯 배치(핀 대체)` | check-artifacts M51, 375px 스크린샷 3장(원룸·투룸·84A) |
| 7 | **M47b** | 이 파일 하단 "M47b 절" | `M47b: 관리자 MFA 등록 실배선 + 강제 전환` | check-artifacts M47b, `mfa.enforce.test.ts`·`mfa.router.test.ts` 통과(미등록 manager의 enroll 허용 케이스 포함), 하네스 exit 0 |

- PE2는 **M50 커밋이 있어야** 시작한다(M50이 파트너스 `Home.tsx`·`Strength.tsx`·`SiteFooter.tsx`·`index.html`을 먼저 고친다). PE2 디자인 원본 `C:/Users/cs376/Downloads/DESIGN.md`는 읽기만. Stitch 참고 산출물 `_prod_batches/PE2_stitch/`는 참고용이며 결함 3건(사진 반복·금액 줄바꿈·내비 누락)은 따르지 않는다.
- 한 배치가 verify를 통과하지 못하면 **그 배치에서 멈추고** `PROGRESS.md`에 실패 원문을 남긴다. 다음 배치로 넘어가지 않는다.


## verify 단축 규칙(2026-09-05 13:50, 이 파일이 각 배치의 verify보다 우선)
- customer-home 배치(M49·M46b·M50·M51)의 verify는 **`cd customer-home && node scripts/check-artifacts.mjs <ID> && npm run harness`** 로 대체한다. 하네스 21게이트가 이미 `tsc --noEmit`·`vitest run`·esbuild 서버 번들을 포함하므로 앞의 `npm run check && npx vitest run && npm run build`는 중복이다(클로드 실측: 하네스 38초, 중복 3단계가 배치당 실행 횟수만큼 1~2분씩 더 든다).
- `npm run build`(vite 클라이언트 빌드 + i18n 셸 + 사이트맵)는 **마지막 배치(M51) 끝에 한 번만** 돈다. 단, `vite.config.ts`·`index.html`·`scripts/build-*.mjs`·`vercel.json`을 건드린 배치는 그 배치에서도 `npm run build`를 돈다(M49의 manus-runtime 제거가 여기 해당).
- partners 배치(PE2a~c)는 `npm run check && npm test`만, `npm run build`는 PE2c 끝에 한 번.
- **대화형 프롬프트가 뜰 수 있는 명령 금지**(`npx <미설치 패키지>`, `npm init`, `gh auth login`, 페이저가 뜨는 `git log` 없는 `--no-pager`). 2026-09-05 M49 실행이 `npx gitleaks`의 "Ok to proceed?"에서 4시간 멈췄다. 외부 도구 검증은 CI에 맡긴다.
- 작업 중 반복 확인은 `npx vitest run <바뀐 테스트 파일>`처럼 **파일 단위**로 하고, 전체 하네스는 커밋 직전 한 번만 돈다.

## M47b 절 — 관리자 MFA 등록 실배선 + 강제 전환 (마지막 배치)
**사실(클로드 확인 2026-09-05)**: `server/_core/mfa.ts`에 `generateTotpSecret`·`generateBackupCodes`·`hashBackupCode`·`verifyTotpToken`·`verifyAndConsumeBackupCode`(otplib)가 있으나 **호출하는 라우터가 없다**. `client/src/components/admin/MfaSetup.tsx:17-19`는 `mockSecret = "JBSWY3DPEHPK3PXP"`·가짜 백업코드로 **검증 없이 통과**(`handleVerify`가 길이만 본다). `AdminAuth.tsx:118`은 `userRank >= 2 && !mfaVerified`면 `MfaSetup`을 띄우고 `onComplete`로 로컬 상태만 바꾼다. `trpc.ts:76-98`은 HOTFIX로 `mfaSetupRequired` 표시만 하고 `MFA_SETUP_GRACE_UNTIL` 이후 차단. 사용자 문서에 `mfaSecret`·`mfaEnabled`·`mfaVerified`·`backupCodeHashes` 필드를 쓰는 DB 코드가 없다(`grep server/db` 0건).
**owns**: `customer-home/server/routers/securityMfa.ts`, `customer-home/server/routers.ts`(라우터 등록 1줄), `customer-home/server/db/userMfa.ts`, `customer-home/server/_core/{trpc,mfa,context}.ts`, `customer-home/server/mfa.router.test.ts`, `customer-home/server/mfa.enforce.test.ts`, `customer-home/client/src/components/admin/{MfaSetup,MfaChallenge}.tsx`, `customer-home/client/src/components/admin/MfaSetup.test.tsx`, `customer-home/client/src/pages/AdminAuth.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/firestore.rules`(users 문서 mfa 필드 클라이언트 쓰기 금지 규칙만), `_prod_batches/M47b/**`
**할 일**
1. `server/db/userMfa.ts`: users 문서에 `mfa: { secretEnc, enabled, verifiedAt, backupCodeHashes[], updatedAt }` 서브필드. `secretEnc`는 기존 `sensitiveEnvelope.ts`(SENSITIVE_ENVELOPE_KEY)로 암호화 저장 — 평문 시크릿 저장 금지, 응답에도 등록 단계 1회만 반환. 클라이언트 SDK로 이 필드 쓰기 금지(`firestore.rules`에 `mfa` 키 클라이언트 write 거부 1줄, 기존 규칙 구조 유지).
2. `routers/securityMfa.ts` (`firebaseAuthedProcedure`, manager 이상): `enroll.start`(secret+otpauth URL+백업코드 8개 생성, 시크릿 암호화 저장, enabled=false) / `enroll.confirm`(TOTP 6자리 검증 → enabled=true, verifiedAt, 감사로그 `mfa_enrolled`) / `challenge.verify`(로그인 세션에서 TOTP 또는 백업코드 → 세션 쿠키에 `mfaVerified` 표시, 기존 `cookies.ts` 세션 구조 사용, 감사로그) / `disable`(super_admin이 다른 관리자 것만, 사유 필수, 감사로그 `mfa_reset`). 레이트리밋: 기존 `rateGuard` 5회/5분 per user. 재사용 공격 방지: 마지막 성공 TOTP 카운터 저장.
3. `trpc.ts`: (b) 분기를 **차단으로 승격** — manager 이상이 `mfa.enabled`가 아니면 `securityMfa.*`·`auth.me`·`auth.logout`만 허용하고 나머지는 `FORBIDDEN MFA_SETUP_REQUIRED`. `MFA_SETUP_GRACE_UNTIL` 로직은 유지(값이 있고 아직 그 날짜 전이면 표시만). `mfaVerified`는 세션 쿠키 값에서 읽는다(사용자 문서가 아니라 로그인 세션 단위).
4. `MfaSetup.tsx`: mock 제거 → `enroll.start` 결과로 QR(`otpauth://` URL을 `qrcode` 패키지 없이 **텍스트 시크릿 + 수동 입력 안내**로, 새 의존성 금지 — 단 이미 설치된 패키지에 QR 생성이 있으면 사용 허용) → 6자리 입력 → `enroll.confirm` → 백업코드 1회 표시·복사. `MfaChallenge.tsx` 신설: 로그인 후 `enabled && !mfaVerified`면 TOTP/백업코드 입력 → `challenge.verify`. `AdminAuth.tsx`: `mfaSetupDone` 로컬 상태 제거, `auth.me`의 `mfaSetupRequired`·`mfaEnabled`·`mfaVerified`로 분기, `MFA_SETUP_REQUIRED` 에러를 받으면 등록 화면으로. 8개 로케일 `mfa.*` 키 실번역(기존 14키 유지 + 신규 키).
5. 테스트: `mfa.router.test.ts`(start→confirm 성공, 잘못된 코드 실패, 백업코드 1회성, 레이트리밋 6회째 차단, agent 역할 접근 거부, 시크릿이 응답·로그에 평문으로 없음), `mfa.enforce.test.ts`(manager 미등록 → 다른 프로시저 FORBIDDEN·securityMfa는 허용, 등록+미인증 → FORBIDDEN, 인증 세션 → 통과, grace 날짜 전 → 표시만), `MfaSetup.test.tsx`(mock 문자열 `JBSWY3DPEHPK3PXP` 부재, confirm 뮤테이션 호출).
6. **유예 env 불필요(사장님 결정 2026-09-05)**: `MFA_SETUP_GRACE_UNTIL` 없이 배포한다. 미등록 관리자는 차단되는 게 아니라 **첫 로그인 시 등록 화면으로 강제 이동**되고(`securityMfa.*`·`auth.me`·`auth.logout`은 항상 허용), 등록을 마치면 바로 사용 가능하다 — 즉 "잠금"이 아니라 "등록 절차"다. 신규 관리자는 회원가입 → 사장님 승인(M42a) → 첫 로그인 MFA 등록 순. `MFA_SETUP_GRACE_UNTIL`은 코드에 남겨 두되(있으면 그 날짜까지 등록을 미룰 수 있음) 기본 흐름·문서에서 언급하지 않는다. 테스트에 "미등록 manager가 securityMfa.enroll.start를 호출할 수 있다" 케이스 필수.
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M47b && npm run harness`

## 완료 후 보고(`_prod_batches/REMAINING_20260905/REPORT.md`)
`git log --oneline -8` 원문, customer-home 하네스 마지막 6줄, partners `npm test`·`npm run build` 마지막 3줄, check-artifacts 8개 결과, PE2 375px 스크린샷 4장·1200px 2장 파일명. push는 하지 않는다(클로드 검수 후 N2).
