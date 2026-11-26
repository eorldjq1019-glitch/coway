# QAHANG1 land 최종 판정 — 합격 (클로드, 2026-11-26 KST)

- 커밋: 4ec804d (owns 7파일, +312/-72). 새 파일 2개는 계약 글자와 바이트 동일, qa-commit.test.mjs 추가 블록 계약 그대로, 지운 줄은 import 1줄(단언 아님).
- verify: 메인 레인 vitest 5파일 79/79 통과 + auth selftest 통과 (_prod_batches/QAHANG1/verify.txt).
- 기계 검수: owns 밖 0, 사라진 시험 0, 시험 +10, 단언 +13, skip 0.
- 검수자: 안티 합격(0/0/0), 노트북 클로드 합격(낮 5), 노트북 클로드2 모름(중 2 = 계약 본문 잘려 보임·PLAN/REPORT 가 diff 에 없음 — 도구 쪽 잘림, 클로드가 글자 대조로 확인), 로컬 불합격(중 1 "async function 충돌" = 오판, 시험 통과로 반증).
- 버전 1 고정 지적: @firebase/auth dist 원문 `DB_VERSION = 1`, `DB_DATA_KEYPATH = 'fbase_key'` — SDK 와 같음. 문제 아님.
- land.mjs check-handoff FAIL: 범위 밖 3건(scenarios/destructive·external·write-safe.mjs)은 .git/info/exclude 로 무시되는 로컬 전용 시나리오 진입 파일(메인과 바이트 동일, 미추적, 커밋에 없음). 원장 두 줄 [오탐] ack(03:22:33.396Z·03:23:06.330Z). 누가 레인에 복사했는지는 확인 불가(12:22:58 생성, _tools grep 0건).
- 남은 낮음: routes-all fetchRole catch 가 시간 초과도 null 로 삼킴(전과 같은 동작, :88 에서 다시 조회), partners scripts/check-*.mjs 도 비코드로 분류(QA 결과에 영향 없음).
- REPORT_QAHANG1.md 는 계약 커밋 줄에 안 넣어 미추적 — QA 결과 커밋 때 같이 넣는다.

## QA 결과 (합친 트리 d44c0e9 = QAHANG1 4ec804d + lane/coway-apexhsts1 1740a40)
- 관리자 전체 QA(JDK 21, 에뮬레이터, lane.mjs): 13:02 시작 → `[auth] 로그인 기록 저장 끝` 뒤 13:05 첫 `[drive] ▶`, 13:27 exit 0. 시나리오 전 멈춤 없음(수정 확인).
- 게이트: check-admin-qa PASS(routes 29·scenarios 139·integration 18/18), check-public-ux·check-partners-ux·check-role-ux·check-read-budget PASS, check-admin-live PASS.
- 실주행 QA(고정형 노트북 remote-dev): 방문 69/69, 위반 0, 로딩 미완료 0, 약 3분.
- 실주행이 30분 넘게 걸린 앞 두 번의 원인: remote-dev 기본 `npm run dev` 는 dotenv 로 `.env` 만 읽어 `.env.local` 의 프로젝트 ID 가 서버에 없었고(FIREBASE_PROJECT_ID not configured), README 9절의 `MFA_ENFORCE=false` 도 빠졌다. 화면마다 90초 대기. `--cmd "MFA_ENFORCE=false FIREBASE_PROJECT_ID=coway-2026 npm run dev -- --port {port}"` 로 해결(코드 변경 없음).
- qa-commit 판정: 합친 브랜치의 partners-recruiting/server/apexRedirect.ts 가 `(?:^|/)server/` 에 걸려 코드로 잡히므로 병합 전 실주행 결과는 오래됨 → 합친 트리로 다시 돌림.
