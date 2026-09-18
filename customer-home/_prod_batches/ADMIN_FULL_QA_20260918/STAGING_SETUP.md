# 스테이징 Firebase 프로젝트 — 인덱스·보안규칙까지 검증하려면 (사장님 계정 작업, 반나절)

> 왜 필요한가: 로컬 에뮬레이터는 복합 인덱스를 **자동 생성**해서 프로덕션의 `FAILED_PRECONDITION`(인덱스 미배포 → 인박스 500, 실제 사고 이력)을 못 잡는다. Security Rules 도 서버가 admin SDK 라 안 탄다. 이 둘을 보려면 실제 Firebase 프로젝트가 하나 더 있어야 한다.
> 결정 상태: **보류**(2026-09-19). 절차만 남긴다.

## 절차 (전부 사장님 계정 `eorldjq2000@gmail.com` 기준. 에이전트는 실행하지 않는다)
1. Firebase 콘솔에서 프로젝트 `coway-2026-staging` 생성, Firestore(Native, asia-northeast3) 활성화.
2. 서비스 계정 키 1개 발급 → 로컬 `customer-home/.env.staging` 에 `FIREBASE_SERVICE_ACCOUNT_JSON` 으로 저장(저장소 커밋 금지, `.gitignore` 에 `.env.staging`).
3. 인덱스·규칙 배포(git 루트 `코웨이/` 에서):
   ```bash
   firebase use --add   # coway-2026-staging 을 alias "staging" 으로
   firebase deploy --only firestore:indexes,firestore:rules --project staging
   ```
   인덱스 63개 빌드 완료까지 수 분~수십 분. `firebase firestore:indexes --project staging` 으로 READY 확인.
4. 시드: `FIRESTORE_EMULATOR_HOST` 를 **비운 채** `.env.staging` 을 로드해 `node scripts/admin-qa/firestore-dump.mjs --load --in ../_emu/dump.json` (마스킹 덤프 그대로).
5. dev 서버를 `.env.staging` 로 기동 → `drive.mjs --base http://localhost:3002 --scenarios routes-all,write-safe,destructive,external` 를 **레인 가드 우회 플래그 `--lane staging`** 으로 실행. (이 플래그는 Q2 범위 밖 — 스테이징을 만들기로 결정하면 별도 소형 배치로 추가.)
6. 규칙 검증은 클라이언트 SDK 직접 접근 경로가 생길 때만 의미가 있다. 현재 `firestore.rules` 는 전면 차단이므로 "전면 차단이 유지되는가"만 `@firebase/rules-unit-testing` 없이 REST 로 1회 확인.

## 비용
- 무료 티어 안에서 충분(문서 ~100건). 인덱스 63개는 무료.
- 사장님 시간 약 30분(콘솔 + 키 발급 + 배포 명령), 인덱스 빌드 대기 별도.

## 하지 않을 것
- 프로덕션 `coway-2026` 의 규칙·인덱스는 건드리지 않는다. 배포 명령에 `--project staging` 이 없으면 실행하지 않는다.
