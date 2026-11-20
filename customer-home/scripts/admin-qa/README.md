# 관리자 QA 실주행 시스템 (Admin QA Lane)

이 문서는 코웨이 관리자 시스템의 실주행 QA 자동화 레인, 시드 관리, 시나리오 추가 규약 및 하네스 게이트 연동 절차를 정의합니다.

---

## 1. 레인 기동 (단일 명령)

전 그룹(라우트 31 + write-safe + destructive + external + integration)을 에뮬레이터 레인에서 실주행하고 facts를 갱신합니다:

```bash
node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external,flag-toggles --integration --ux --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json
```

> **주의**: 레인 실행 시 `routes-all`이 반드시 포함되어야 합니다 (`judge` 판정기가 routes 31건을 상시 요구함).

---

## 2. 시드 데이터 갱신 절차 (Q1)

프로덕션 Firestore 문서를 마스킹(합성값)해 덤프하고, 로컬 에뮬레이터에 주입·검증·export 하는 시드 갱신 명령:

```bash
node scripts/admin-qa/firestore-dump.mjs --dump --out scripts/admin-qa/seed/dump.json && node scripts/admin-qa/firestore-dump.mjs --load-and-verify --in scripts/admin-qa/seed/dump.json --export scripts/admin-qa/seed/export
```

- 프로덕션 쓰기 0건 보장 (읽기 전용 마스킹 덤프).
- PII(이름, 전화번호, 이메일, 계좌번호 등)는 합성값으로 전면 마스킹 처리 후 저장됩니다.

---

## 3. 시나리오 추가 규약

신규 관리자 mutation 또는 UI 화면 추가 시 아래 3단계를 엄격히 준수합니다:

1. **`expected.json`에 id 추가 (클로드 승인 필수)**:
   - 임의로 `expected.json`에 항목을 추가하거나 allowedSkips를 확장할 수 없습니다.
   - 그룹 분류(`write-safe`, `destructive`, `external`, `integration`) 및 UI 필수 여부(`uiRequired`)를 사전 확정합니다.
2. **시나리오 파일 구현 (`scripts/admin-qa/scenarios/`)**:
   - `write-safe-*.mjs`, `destructive-*.mjs`, `external-*.mjs` 중 적합한 파일에 시나리오 함수를 등록합니다.
   - 단일 책임 및 200줄 규칙을 준수합니다.
3. **`selectors.mjs` 사용**:
   - UI 클릭/입력 셀렉터는 하드코딩하지 않고 `scripts/admin-qa/selectors.mjs`에 정의된 상수를 import하여 사용합니다.

---

## 4. 프로덕션 A1 절차 & 정리 도구

프로덕션 환경에서 실제 사장님 계정(MFA)으로만 검증해야 하는 고위험 17건(A1)에 대한 절차:

- **체크리스트**: [`scripts/admin-qa/prod-a1-checklist.md`](./prod-a1-checklist.md) 참조.
  - 에이전트는 프로덕션에 직접 로그인하거나 클릭하지 않습니다.
  - 생성/수정/삭제를 1개 단위로 즉시 수행하며, 표식 접두사(`QA_<YYYYMMDD>_xx`)를 강제합니다.
- **잔여 문서 정리 (`prod-cleanup.mjs`)**:
  ```bash
  # 1. 대상 문서 조회 (조회만 수행, 삭제 0건)
  node scripts/admin-qa/prod-cleanup.mjs --prefix QA_20260919
  
  # 2. 문서 재확인 후 실제 삭제
  node scripts/admin-qa/prod-cleanup.mjs --prefix QA_20260919 --confirm
  ```

---

## 5. 하이브리드 레인 보안 경고 (Auth 격리)

- **Auth는 프로덕션 연동**:
  - Firebase Auth는 에뮬레이터 쓰기(F3 위반)를 하지 않으며, 시드된 고정 QA 관리자 계정(`OWNER_OPEN_ID` / president 권한)을 사용합니다.
  - 회원가입이나 Auth 계정 변조를 유발하는 테스트는 UI 모드가 아닌 API 모드 또는 통합 테스트(`integration`)로 격리합니다.

---

## 6. 하네스 게이트 동작 (평시 vs --full)

`checkAdminQaGate`는 2가지 모드로 작동합니다:

### ① 평시 모드 (`npm run harness`)
- `_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json`의 정적 무결성을 1초 이내에 검사합니다:
  1. `facts-full.json` 파일 존재 여부
  2. `lane.nonce` 식별자 존재
  3. **커밋 신선도 (`isFactsCurrent`)**: `lane.commit`이 현재 HEAD와 일치하거나 비코드 파일만 변경되었는지 검사 (오래된 커밋 결과면 FAIL, 7일 규칙 삭제)
  4. **집합 완전 일치**: `routes.total === 31`, `routes.fail === 0`, `expected.json`의 3대 그룹(`write-safe`, `destructive`, `external`) 전건 PASS
  5. **통합 테스트 일치**: `integration` 결과 18/18 PASS, skipped 0, fail 0
- 위반 시 레인 실주행 갱신 명령어를 안내하며 FAIL 처리됩니다.

### ② `--full` 모드 (`node scripts/check-admin-qa.mjs --full`)
- Firebase CLI (`firebase --version`) 가용성을 사전 점검합니다 (실패 시 즉시 FAIL).
- `lane.mjs`를 포그라운드에서 스폰하여 전 그룹 실주행을 완료한 뒤 평시 판정을 수행합니다.

---

## 7. `--full` 실측 소요 시간 및 타임아웃 예산

| 단계 (Stage) | 시나리오 수 | 타임아웃 상한 (`STAGE_TIMEOUT_MS`) | 실측 소요 시간 (p95) |
|---|---|---|---|
| `routes-all` | 31 라우트 | 6분 (360,000ms) | 약 45초 |
| `write-safe` | 69 시나리오 | 20분 (1,200,000ms) | 약 3분 40초 |
| `destructive` | 40 시나리오 | 20분 (1,200,000ms) | 약 2분 10초 |
| `external` | 18 시나리오 | 6분 (360,000ms) | 약 55초 |
| `integration` | 18 테스트 | 5분 (300,000ms) | 약 15초 |
| **전체 합계** | **176건** | **총 57분 상한** | **약 7분 45초 (p95)** |

> 과거 5분 단일 예산 가정을 폐기하고, 단계별 독립 타임아웃 가드를 적용하여 안전하게 관리합니다.
 
---

## 8. 화면 품질 점검 (`--ux`)

`--ux` 플래그는 관리자 전 화면의 렌더링 품질과 사용성을 종합 점검하여 결함을 사전에 차단합니다.

### ① 측정 항목
1. **렌더 글자 대비 (Contrast)**: `contrast-audit.browser.js` 기반 WCAG 2.x 상대휘도 검사 (본문 4.5:1, 큰 글씨 3:1 미만 시 위반). 조상 반투명 색상까지 누적 합성 판정.
2. **화면 밖 잘림 (Clip)**: 가로 스크롤 컨테이너 밖으로 넘친 요소 검출 (뷰포트 초과, `fixed` 및 워터마크 제외).
3. **콘솔 오류 (Console Errors)**: 런타임 콘솔 에러 전수 수집.
4. **날짜 없는 시각 (Time-only)**: "오후 6:34" 등 날짜 맥락 없는 시각 단독 노출 검출 (`fmtRelativeKst` 미적용 건).
5. **영어 잔여 문구 (English)**: 관리자 화면 내 한글화 누락된 11자 이상 영어 텍스트 검출 (COWAY, API, CSV 등 공용 약어 제외).
6. **열린 상태 점검**: 기본 페이지뿐 아니라 대시보드 알림 창, 고객 신규 등록 모달, 고객 상세 3개 탭(인테이크/견적/예약)까지 열어서 측정.
7. **테마 & 뷰포트 교차**: 3개 테마(light, green, dark) × 2개 뷰포트(PC 1280×900, 모바일 375×812) 전수 검사 (180+ 상태).

### ② 실행 명령
```bash
# 전체 레인과 함께 실주행
node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external,flag-toggles --integration --ux --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json
```

### ③ 통과 기준
- **0건이 기준**: `contrast`, `clip`, `consoleErrors`, `timeOnly`, `english`, `navFail` 항목이 모두 **0건**이어야 하며, 측정 화면 수 `total >= 180`이어야 하네스 게이트(`checkAdminQaGate`)를 통과합니다.

---

## 9. 배포 전 실주행 (Live Read-Only QA)

운영 Firestore 읽기 전용으로 관리자 화면 5역할을 기계 점검합니다.

### ① dev 서버 기동
`.claude/launch.json`의 `"coway-admin-qa"` (Git Bash) 설정을 사용하거나 아래 환경변수로 기동합니다:
```bash
MFA_ENFORCE=false FIREBASE_PROJECT_ID=coway-2026 PORT=3002 npm run dev
```

### ② 실행 명령
```bash
node scripts/admin-qa/live.mjs --base http://localhost:3002 --out _prod_batches/ADMIN_LIVE_QA
```

### ③ 결과 위치
- facts 파일: `_prod_batches/ADMIN_LIVE_QA/facts-live.json`
- 바뀐 화면 스크린샷: `_prod_batches/ADMIN_LIVE_QA/*.png`

### ④ 절대 준수 사항: 쓰기 금지
- live 모드는 운영 데이터 **읽기 전용**입니다.
- 발급, 탈퇴, 삭제, 내보내기, 등록, 수정 등의 **쓰기 버튼은 절대 누르지 않습니다**.
- 쓰기 시나리오 이름(`write-safe`, `destructive`, `external`)이 인자로 전달되면 스크립트가 즉시 오류로 중단됩니다.

