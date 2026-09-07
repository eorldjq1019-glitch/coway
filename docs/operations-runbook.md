# 코웨이 지점 통합 시스템 실운영 런북 (Operations Runbook)

> 제품 운영 매뉴얼 → `customer-home/docs/product-operations-manual.md`

본 문서는 코웨이 고객용 홈투어 쇼룸(`customer-home`) 및 파트너스 리크루팅(`partners-recruiting`) 시스템의 실운영 배포, 인덱스 동기화, 배치 크론, 환경 변수, 백업 및 복구 절차를 정의합니다.

---

## 1. Firestore 복합 인덱스 배포 (Indexes Deployment)

새로운 쿼리(예: `partnerSettlements` 파트너별 정산, `consultationRequests` 대리접수/SLA) 배포 시 복합 인덱스를 Firebase에 선반영해야 합니다.

### 배포 명령어
```bash
firebase deploy --only firestore:indexes
```
- 인덱스 정의 파일: `firestore.indexes.json` (루트 단일 원본)
- 사전 검증: `npm run harness`의 `check-indexes` 게이트를 통해 쿼리와 인덱스 정의 파일의 100% 일치를 검증합니다.

---

## 2. GitHub Actions 자동화 배치 크론 (Scheduled Crons)

Vercel Hobby 플랜 크론 제약을 우회하고 프로덕션 안정성을 확보하기 위해 GitHub Actions 워크플로 2종으로 분리 실행합니다.

### 2.1 워크플로 목록
1. **나이틀리 배치 (`.github/workflows/cron.yml`)**:
   - 실행 주기: 매일 새벽 (03:00 KST)
   - 6단계 원자적 파이프라인:
     1. `retention-purge`: 5년 보관 만료 데이터 마스킹/파기
     2. `purge-envelopes`: 만료된 전자서명 봉투 영구 삭제
     3. `expire-agent-pending`: 72시간 미확정 대리접수 리드 만료
     4. `aggregate-daily`: 지점/파트너 일별 리드 및 실적 집계
     5. `run-publications`: 예약된 씬/콘텐츠 자동 공개
     6. `retry-sync`: 외부 CRM 전송 실패 건 재시도
2. **상시 간이 배치 (`.github/workflows/cron-fast.yml`)**:
   - 주기: 30분 단위 실행 (예약 반영 및 동기화)

### 2.2 보안 인증 (`CRON_SECRET`)
- 모든 크론 엔드포인트(`/api/cron/*`)는 `Authorization: Bearer <CRON_SECRET>` 헤더를 요구합니다.
- GitHub Actions Secrets에 `CRON_SECRET`이 등록되어 있어야 하며, 불일치 시 401 Unauthorized로 즉시 차단됩니다.

---

## 3. 프로덕션 환경 변수 (Environment Variables & Fail-Closed)

### 3.1 Customer Home 필수 환경 변수
- `FIREBASE_SERVICE_ACCOUNT_JSON`: Firebase Admin SDK 서비스 계정 키 JSON
- `SUPABASE_URL`: Supabase 프로젝트 URL
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase Service Role 키 (보안 격리)
- `JWT_SECRET`: 32자 이상의 세션 서명 비밀키 (미설정 또는 32자 미만 시 Fail-Closed 기동 차단)
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`: 분산 락 및 레이트 리밋용
- `CRON_SECRET`: 배치 크론 엔드포인트 보호 시크릿
- `OWNER_OPEN_ID`: 시스템 소유자 OpenID

### 3.2 Partners Recruiting 필수 환경 변수
- `FIREBASE_SERVICE_ACCOUNT_JSON`: Firebase Admin SDK 키 (customer-home과 동일 Firestore 공유, 누락 시 부팅 실패)
- `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`: 파트너 DB 접근용 (누락 시 부팅 실패)
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`: 분산 락 및 레이트 리밋용 (누락 시 부팅 실패 - Fail-Closed)
- `JWT_SECRET`: 파트너스 불필요 (customer-home 전용 세션 서명 키)
- `VITE_FIREBASE_*`: 프론트엔드 Firebase 초기화 키
- 자세한 파트너스 배포 세부 규격은 [partners-recruiting/OPERATIONS.md](../partners-recruiting/OPERATIONS.md)를 참조하세요.

---

## 4. 백업 및 재해 복구 (Backup & Disaster Recovery)

### 4.1 Firestore 자동 백업
- 주기: 매일 새벽 04:00 (나이틀리 완료 후)
- 저장 대상 버킷: `FIRESTORE_BACKUP_BUCKET` (Google Cloud Storage)
- 수동 백업 트리거:
```bash
gcloud firestore export gs://$FIRESTORE_BACKUP_BUCKET/backups/$(date +%Y%m%d_%H%M%S)
```

### 4.2 롤백 및 복원 절차
1. 이전 커밋으로 소스 롤백 배포 (`git revert` 또는 Vercel 대시보드 Promote)
2. Firestore 백업 데이터 복원:
```bash
gcloud firestore import gs://$FIRESTORE_BACKUP_BUCKET/backups/<TARGET_BACKUP_DIR>
```

### 4.3 스테이징 복원 리허설 (Restore Rehearsal)
- 워크플로: `.github/workflows/restore-rehearsal.yml` (`workflow_dispatch`)
- 목적: 운영 데이터 파기/오염 위험 없이 스테이징 격리 프로젝트(`coway-staging`)에 백업 데이터를 실복원하여 복구 가능성을 정기 실증
- 안전 장치: 프로덕션 프로젝트 ID로의 직접 복원 자동 차단 (Safety barrier) 및 `dry_run` 모드 지원

---

## 5. 비상 대응 및 보안 복구 절차 (Emergency & Security)

### 5.1 관리자 MFA 복구
- 최고관리자/팀장 계정의 TOTP OTP 단말 분실 또는 QR 재발급이 필요한 경우 비상 복구 절차를 따릅니다.
- 복구 가이드: [_prod_batches/M52/RECOVERY.md](../_prod_batches/M52/RECOVERY.md)
- 비상 OTP 우회 키는 암호화 격리 저장되며, 1회용 복구 코드를 통한 세션 재설정이 가능합니다.

### 5.2 개인정보(PIPA) 삭제 요구권 대응
- 고객이 고객 포털에서 개인정보 삭제 요청 시 10일 이내 관리자가 인박스에서 확인 및 파기 실행.
- 계약 성립 건 등 전자상거래법 제6조에 따른 5년(1826일) 법정 보존 대상은 마스킹 대상에서 안전하게 제외(보존 사유 명시).

### 5.3 개인정보 및 계약 데이터 보존·파기 자동화 정책
- **보존 판정 이원화 (계약 5년 / 일반 1년)**:
  - **계약 체결 및 설치 완료 건 (`installed`, `completed`, 또는 `contractNumber` 보유)**: 전자상거래법 제6조에 따라 **5년(1826일)**간 법정 의무 보존. 완료 시점 기준 1826일 경과 후 야간 배치(`retention-purge`)를 통해 비식별화 자동 파기.
  - **일반 비계약 상담 건**: 개인정보보호법에 따라 기본 365일 보존 후 자동 파기.
- **주민등록번호(민감정보 봉투) 보관 및 야간 자동 파기**:
  - 지점의 본사 월간 보고 위탁 업무 수행을 위해, 본사 접수 완료일(`submittedToHqAt`) 기준 기본 **60일**(`sensitiveEnvelopeDays`, 관리자 설정에서 30~90일 범위 조정 가능) 보존 후 야간 배치(`purge-envelopes`)에서 영구 자동 파기 (`sensitive_envelope_delete`, reason `hq_transferred_auto`).
  - 본사 접수일이 기록되지 않은 건은 오파기 방지를 위해 파기 대상에서 제외하고 경고 로그를 기록합니다.
  - 주소, 연락처, 계약 이력 등 일반 비즈니스 데이터는 계약 5년 보존 규격에 따라 상담 기록에 안전하게 유지됩니다.
- **개인정보 감사로그 1년(365일) 보존 및 자동 파기**:
  - 개인정보 접근 및 처리 기록(감사로그)은 1년(365일) 동안 안전하게 보존되며, 이후 야간 배치(`purge-audit-logs`)를 통해 일괄 자동 파기됩니다.
  - 파기 이력은 순환 기록 방지를 위해 감사로그 자체가 아닌 `retention_runs` 별도 컬렉션에 보존됩니다.

---

## 6. 본사 보고용 암호화 내보내기 (HQ Report Encrypted Export)

지점의 월간 본사 위탁 보고 업무를 위해 주민등록번호가 포함된 암호화 XLSX 파일을 생성하는 절차입니다.

### 6.1 보안 규격 및 접근 통제
- **접근 권한**: 사장(`president`) 및 최고관리자(`super_admin`) 전용 (`presidentProcedure`, 팀장/상담원 접근 시 403 차단).
- **대상 범위**: 본사 접수 완료일(`submittedToHqAt`) 기준 **60일 이내**이며, 민감정보 암호화 봉투가 보관 중인 건만 포함 (봉투 파기/만료 건 제외).
- **암호화 규격**: 평문 CSV 내보내기 금지. `xlsx-populate` 기반 **AES-256 암호화 XLSX**로만 생성.
- **1회용 비밀번호**: 16자 난수로 서버 생성되어 화면에 1회만 제공 (재조회 불가).
- **파일 저장 및 만료**: Cloudflare R2 `hq-reports/`에 저장되며, **10분 유효 서명 URL** 발급.
- **감사 추적**: WORM 감사로그 `hq_report.export`에 수행자, 사유(최소 5자), 건수, `consultationIds`, 파일 SHA-256 해시 영구 기록.
- **운영 횟수**: 사장님 결정(2026-09-07)에 따라 횟수 제한 없음(사유 필수 및 감사로그 통제).


