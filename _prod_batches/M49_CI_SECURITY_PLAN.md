# M49 — 보안 검사 자동화(CI) + 자격증명 위생 (코웨이 저장소 전체)

> 사장님 지시(2026-09-04): "AI한테 보안 봐줘 맡기지 말고 자동화. gitleaks·npm audit·Semgrep/CodeQL을 CI에, 인증은 검증된 것, 키는 서버 env." 실행 순서: M47·M48과 무관하게 **언제든** 가능(`.github/**`·루트 설정만 건드림). 재해석 금지, 독립 커밋, push 금지.

## 현재 사실 (2026-09-04 클로드 확인)
- CI: `.github/workflows/{customer-home-ci,partners-recruiting-ci,firestore-backup}.yml` 존재. customer-home CI는 push·PR에서 `npm ci → npm audit --omit=dev --audit-level=high → check → test → build`. **gitleaks·Semgrep·CodeQL 없음.** 하네스(`npm run harness`, 20게이트)는 CI에서 돌지 않는다(로컬만).
- 로컬 시크릿 스캔은 자작 `scripts/harness/secret-scan.mjs`(92줄, 패턴 6개) — 커밋 이력은 보지 않는다.
- pre-commit 훅 없음(husky 미설치).
- 인증: 관리자 = Firebase Auth(검증된 IdP) + 서버 ID 토큰 검증 → 이미 "직접 짜지 않음" 원칙 충족. 고객·파트너 = 서버 HMAC 토큰(M34a·M35f 잠금). Supabase RLS는 M35e가 SQL 문서화, **콘솔 적용은 사장님 몫(미완)**.
- 키 위치: 클라이언트 번들에 서버 키 0건(M34 확인). `VITE_*`는 공개값만. R2·Firebase 서비스계정·Supabase service_role·JWT·HMAC 시크릿 전부 서버 env.
- **git 원격 URL에 GitHub 개인 액세스 토큰이 평문으로 박혀 있다**(`git remote get-url origin` → `https://x-access-token:ghp_…@github.com/...`). `_prod_batches/**`·커밋 이력에는 유출 0건(grep 확인). 로컬 `.git/config`에만 있으나, 이 토큰이 `git remote -v` 출력·에이전트 로그·스크린샷에 찍힐 위험이 상시 존재한다.

## 할 일
1. **gitleaks**: 루트 `.gitleaks.toml`(기본 규칙 + 우리 패턴: `PARTNER_PORTAL_SECRET=`, `x-access-token:`, `pub-[0-9a-f]{32}\.r2\.dev`는 공개값이라 allowlist). 워크플로 `security.yml`: `gitleaks/gitleaks-action@v2`로 **전체 이력 스캔**(`fetch-depth: 0`), PR·push·주 1회 스케줄. 로컬: `npx gitleaks protect --staged`를 pre-commit에.
2. **Semgrep**: `security.yml`에 `semgrep/semgrep-action`(무료 규칙셋 `p/typescript`, `p/nodejs`, `p/owasp-top-ten`, `p/react`) — 결과 SARIF 업로드. 우리 규칙 3개를 `.semgrep.yml`에 추가: `process.env.X || "리터럴"` 시크릿 폴백 금지, `z.any()` 금지(공개 라우터), `dangerouslySetInnerHTML` 사용 시 escape 함수 동반 필수.
3. **CodeQL**: `github/codeql-action`(javascript-typescript). **주의**: private 저장소는 GitHub Advanced Security 없이는 CodeQL이 실행되지 않는다 — 워크플로는 넣되 `continue-on-error: true`로 두고, 실행 불가 시 REPORT에 "private repo — CodeQL 미실행, Semgrep이 대체" 명시. 공개 전환/플랜 결정은 사장님.
4. **npm audit 강화**: 현재 CI의 `--omit=dev`는 유지(런타임 위험 기준), 별도 job으로 `npm audit --audit-level=critical`(dev 포함)을 **경고 job**(실패해도 머지 차단 안 함, 결과 코멘트). 로컬 하네스 audit 게이트의 네트워크 SKIP은 CI에서는 **FAIL로**(CI는 네트워크가 있어야 정상).
5. **하네스를 CI에**: customer-home CI에 `npm run harness` 단계 추가(현재 check/test/build만). Firestore 연결이 필요한 게이트가 있으면 CI용 mock env(`FIREBASE_SERVICE_ACCOUNT_JSON` 더미 + `NODE_ENV=test`)로 돌아가는지 확인, 안 되면 그 게이트만 `CI=true`에서 SKIP 표시(조용한 통과 금지).
6. **pre-commit**: `husky` + `lint-staged` 설치 — staged 파일에 `gitleaks protect --staged`, `node scripts/harness/secret-scan.mjs`, `tsc --noEmit`(변경 패키지만). 훅은 30초 이내여야 한다(느리면 개발자가 `--no-verify`를 습관화한다).
7. **브랜치 보호(설정, 사장님)**: GitHub → Settings → Branches → `main`에 "Require status checks"(customer-home-ci, partners-recruiting-ci, security) + "Require PR". 지금은 `git push origin main` 직접 push 구조라 **N2 push 플랜을 PR 기반으로 바꿀지** 결정 필요 — 권고: 당장은 직접 push 유지 + status check만 필수로(push 후 실패 시 알림).
8. **원격 URL 토큰 제거(사장님, 코드 아님)**: `git remote set-url origin https://github.com/eorldjq1019-glitch/coway.git` 후 Git Credential Manager(Windows 기본)로 로그인 1회. 기존 `ghp_…` 토큰은 GitHub → Settings → Developer settings → Tokens에서 **폐기·재발급**. agy가 push할 때도 Credential Manager를 쓰므로 동작에 영향 없음. 이 항목은 REPORT에 "사장님 수행 필요"로만 적고 agy는 건드리지 않는다.
9. **Dependabot**: `.github/dependabot.yml`(npm, 주 1회, customer-home·partners-recruiting 두 디렉터리, 보안 업데이트만 자동 PR).
10. 파트너스 CI에도 1·2·4 동일 적용.
**owns**: `.github/workflows/**`, `.github/dependabot.yml`, `.gitleaks.toml`, `.semgrep.yml`, `.husky/**`, `customer-home/package.json`, `customer-home/package-lock.json`, `partners-recruiting/package.json`, `partners-recruiting/package-lock.json`, `customer-home/scripts/harness.mjs`(CI에서 audit SKIP→FAIL 분기만), `_prod_batches/M49/**`
**verify**: `cd customer-home && npm run check && npm run harness && cd .. && npx gitleaks detect --source . --no-git --redact 2>&1 | tail -3 && node customer-home/scripts/check-artifacts.mjs M49`
(gitleaks 미설치면 `npx gitleaks`가 내려받는다. 네트워크 불가 시 REPORT에 명시하고 워크플로 YAML 문법만 `node -e "require('js-yaml')..."`로 검증.)

## 이 플랜이 맡지 않는 것
- "인증/권한을 직접 짜지 말라"는 이미 충족(Firebase Auth). 고객·파트너 토큰은 세션이 아니라 링크 인증이라 Auth.js 대상이 아니다.
- Supabase RLS 적용은 M35e 문서대로 사장님 콘솔 작업.
- 코빌원(MY-DB·COBIL-admin)에 같은 CI를 붙이는 것은 코빌원 S1~S6 백로그에 항목으로 추가한다(이 플랜 완료 후 클로드가 기록).
