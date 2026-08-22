# Firestore 정기 백업 스크립트

## 배경
현재 Firestore(coway-2026 프로젝트, 두 앱이 공유)에 백업/재해복구 전략이
전혀 없다. Google Cloud의 관리형 Firestore export 기능을 이용해 정기적으로
Cloud Storage에 백업하는 일회성 실행 가능한 스크립트를 만든다.

**주의**: `PLAN_REDIS_RATELIMIT.md`, `PLAN_SENTRY.md`가 이 디렉토리에서 동시에
진행 중이다. 이 작업이 읽어야 할 계획 파일은
**이 파일(`PLAN_FIRESTORE_BACKUP.md`)** 자체이며, `server/rateLimit.ts`,
`server/_core/monitoring.ts` 관련 파일은 절대 건드리지 말 것.

## 작업
1. 신규 `scripts/backupFirestore.mjs`(이 앱의 일부로 커밋할 유틸리티, 이번엔
   삭제하지 말 것 — 재사용 가능한 정기 실행 스크립트):
   - `.env.local` 또는 `FIREBASE_SERVICE_ACCOUNT_JSON` 환경변수로 인증.
   - Google Cloud Firestore Admin API(`@google-cloud/firestore`의
     `v1.FirestoreAdminClient` 또는 `firebase-admin`이 이미 노출하는 방식)로
     `exportDocuments` 호출, 대상 버킷은 환경변수
     `FIRESTORE_BACKUP_BUCKET`(예: `gs://coway-2026-firestore-backups`)에서
     읽음 — 버킷이 실제 존재하는지는 이 스크립트가 확인할 필요 없음(실행 시점에
     사용자가 준비).
   - 실행 시 진행 상황과 결과(operation name)를 콘솔에 출력.
   - 버킷 환경변수가 없으면 명확한 에러 메시지와 함께 종료(1) — 조용히 실패하지
     말 것.
2. `package.json`에 `"backup:firestore": "node scripts/backupFirestore.mjs"`
   스크립트 추가.
3. `.env.example`에 `FIRESTORE_BACKUP_BUCKET=` (값 비움) 주석과 함께 추가:
   `# 선택: Firestore 정기 백업 대상 GCS 버킷. 미설정 시 backup:firestore
   스크립트가 에러로 안내함`.
4. **실제로 이 스크립트를 지금 실행하지는 말 것** — 버킷이 아직 없어서 실패할
   것이고, 이건 스크립트 준비 작업이지 실제 백업 실행 작업이 아니다.

## 검증
- `node scripts/backupFirestore.mjs` 실행 시(버킷 환경변수 없는 현재 상태)
  적절한 에러 메시지로 정상 종료하는지만 확인(성공적 백업 실행까지는 검증
  범위 아님).
- `npx tsc --noEmit` 통과 (스크립트가 TS라면; JS(.mjs)면 생략 가능)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
