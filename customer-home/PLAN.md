# Firestore 보안 규칙 API 배포 (firebase-admin SDK, 대화형 로그인 없이)

## 배경
`C:\Users\cs376\안티그래비티\코웨이\firestore.rules`(리포 루트, 이미 작성됨 —
클라이언트 직접 접근 전면 차단하는 규칙)를 실제 Firebase 프로젝트에 배포해야
한다. 이 디렉토리(`customer-home/`)에 `.env.local`로 `FIREBASE_SERVICE_ACCOUNT_JSON`
서비스 계정 자격증명이 이미 준비되어 있다(project_id: coway-2026). `firebase login`
같은 대화형 CLI 로그인은 쓰지 말고, 이미 설치된 `firebase-admin` 패키지의
Security Rules API(`admin.securityRules()`)로 프로그래밍 방식 배포한다.

## 작업
1. `customer-home/` 안에 일회성 스크립트 `deployFirestoreRules.mjs`(또는 `.ts`,
   임시 파일 — 작업 완료 후 삭제할 것, 커밋하지 말 것) 작성:
   - `dotenv/config`로 `.env.local`의 `FIREBASE_SERVICE_ACCOUNT_JSON` 로드.
   - `firebase-admin/app`의 `initializeApp({ credential: cert(serviceAccount) })`로 초기화
     (이미 `server/_core/firestore.ts`에 같은 패턴이 있으니 그대로 참고할 것 —
     단, 이 스크립트는 독립 실행이므로 새로 초기화).
   - `../../firestore.rules`(리포 루트) 파일을 읽어서
     `admin.securityRules().releaseFirestoreRulesetFromSource(rulesSource)`로 배포.
   - 성공 시 콘솔에 성공 메시지와 project_id 출력, 실패 시 에러 메시지 그대로 출력
     (에러를 삼키지 말 것).
2. 스크립트 실행: `node deployFirestoreRules.mjs` (또는 tsx로).
3. **배포 성공을 실제로 확인한 뒤 스크립트 파일을 삭제할 것** (일회성 배포
   도구이지 이 앱의 일부가 아님 — 커밋 대상에 포함시키지 말 것).
4. `.env.local` 파일은 그대로 두되(로컬 전용, 이미 gitignore됨) 절대 커밋하지 말 것.

## 검증
- 스크립트 실행 로그에서 배포 성공 메시지 확인
- `git status`로 `deployFirestoreRules.mjs`가 삭제되어 작업 트리에 안 남아있는지,
  `.env.local`이 스테이징되지 않았는지 확인
- 이 작업은 커밋할 코드 변경이 없다(일회성 배포 스크립트는 삭제됨) — 커밋하지
  말고 결과만 보고할 것
