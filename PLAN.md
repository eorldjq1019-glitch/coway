# 코웨이 배포 구조 근본 수정 (Vercel 프로젝트 분리)

## 배경
루트 `vercel.json`이 "코웨이 파트너스 리크루팅"만 빌드하도록 되어 있어 "코웨이 고객용 홈페이지"는
배포물 자체가 존재하지 않아 404가 발생한다. 두 서브폴더(`코웨이 고객용 홈페이지/vercel.json`,
`코웨이 파트너스 리크루팅/vercel.json`)는 이미 각각 독립적으로 완결된 빌드/rewrite 설정
(`buildCommand: npm run build`, `outputDirectory: dist`, `/api/(.*) → /api/index.ts`)을
갖고 있으므로, 루트에서 억지로 하나로 묶는 통합 파이프라인 자체가 불필요하고 근본 원인이다.
이 두 앱은 애초에 설계상 물리적으로 분리된 별개 프로젝트다.

## 목표
루트의 통합 배포 파이프라인을 제거하고, 두 서브폴더를 각각 독립 Vercel 프로젝트로 배포한다.

## 작업 범위

### 1. 코드 정리 (agy가 실행)
- 루트 `vercel.json` 삭제 (더 이상 통합 빌드 불필요)
- 루트 `index.html` 삭제 (서비스 선택 랜딩 페이지 — 더 이상 필요 없음, 각 서비스는 자기 도메인에서 바로 접속)
- 루트 `copy-dist.js`, `copy-dist.cjs` 삭제 (mirroring 로직 불필요)
- 루트 `dist/` 디렉토리 삭제 (통합 빌드 산출물, 더 이상 생성 안 함)
- 각 서브폴더의 `vercel.json`은 그대로 유지 (이미 정상)

### 2. 이미지 에셋 수정 (agy가 실행, "코웨이 고객용 홈페이지" 대상)

**주의: 먼저 `server/_core/storageProxy.ts`의 `GET /manus-storage/*` 라우트가 로컬
`client/public/manus-storage` 정적 파일을 가리는지(shadow) 라우트/정적 미들웨어 순서를
확인할 것.** 만약 이 프록시 라우트가 우선 매칭되면, 아래 로컬 파일을 아무리 고쳐도
실제 배포 환경에서는 반영 안 될 수 있음 — 이 경우 프록시 라우트 우선순위를 낮추거나
로컬 정적 서빙이 우선하도록 조정 필요.

**(a) 확장자는 .png/.jpg인데 실제 내용이 SVG 텍스트라 브라우저가 못 읽는 파일 → 실제 래스터
이미지로 재생성 (`client/public/manus-storage/` 아래, 코드가 참조하는 것 위주로 우선순위):**
- `air-purifier_7015fd9d.png`, `bathroom-water-softener-composited_ed701cbd.png`,
  `bidet_7d051871.png`, `dehumidifier_a4afb4d0.png`, `induction_5a4af1a7.png`,
  `kitchen-water-purifier-composited_25dd5814.png`, `massage-chair_f201ba04.png`,
  `mattress_93b7e058.png`, `style-care_d58792b6.png`, `water-purifier_5bcf60f9.png`,
  `water-softener_07fccdf4.png`, `coway-living-expanded_24f70988.jpg`,
  `rental-bedroom_2f55b638.jpg`, `rental-entry_407351a2.jpg`, `rental-exterior_bb502fb8.jpg`
  (마지막 파일은 `server/sharePreview.ts:24`에서 OG 이미지로도 쓰임 — SNS 공유 미리보기에도 영향)
- 참조처 없는 orphan 파일(우선순위 낮음, 여유 있으면 같이 정리): `img_bg_bt_01-*.png`,
  `coway-merit-flexible-time_10ecbb24.jpg`, `coway-merit-income_db7096b6.jpg`,
  `coway-merit-performance_432a64a6.jpg`, `coway-merit-support_1adb263d.jpg`

**(b) 코드가 참조하지만 파일 자체가 존재하지 않는 이미지:**
- `client/src/pages/Home.tsx:109` — 헤더/네비 로고 `rental-logo_40f77fff.png` (`alt="우리집 렌탈 가이드"`).
  저장소 어디에도 이 이름의 파일이 없음 → 신규 로고 이미지 생성 필요.
- `server/seedProducts.ts`가 참조하는 8개 해시(`massage-chair_c7b5f00e.png`,
  `water-purifier_a6caeb36.png`, `induction_49cb2e44.png`, `bidet_8390b135.png`,
  `water-softener_ee784869.png`, `styler_97b9195b.png`, `dehumidifier_faae48b1.png`,
  `matrix_627a69bc.png`)는 실제 `manus-storage` 폴더의 어떤 파일과도 해시가 안 맞음.
  이 스크립트는 `node server/seedProducts.ts`로 별도 실행하는 DB 시딩 CLI라 당장 프로덕션
  런타임에는 영향 없지만, 시딩을 돌리는 순간 DB에 깨진 이미지 경로가 들어감 — (a)에서 재생성한
  실제 파일 해시명으로 `seedProducts.ts`의 참조를 맞추거나, 신규 파일을 해당 해시명으로 생성.

### 3. Vercel 대시보드 설정 (사용자 본인이 직접 수행 — 계정 설정이라 Claude가 대신 못 함)
- 기존 통합 Vercel 프로젝트는 그대로 두거나 삭제 (사용자 판단)
- 신규 프로젝트 A: Root Directory = `코웨이 고객용 홈페이지`, 프레임워크 자동 감지(Vite) 확인
- 신규 프로젝트 B: Root Directory = `코웨이 파트너스 리크루팅`, 프레임워크 자동 감지(Next.js) 확인
- 각 프로젝트에 원하는 서브도메인/커스텀 도메인 연결 (예: `customer.xxx.com`, `partners.xxx.com`)
- 두 프로젝트 모두 동일 Git 저장소를 가리키되 Root Directory만 다르게 설정 (Vercel의 Monorepo 지원 기능)

## 검증
- 두 프로젝트 각각 `npm run build` 로컬 성공 확인 (agy가 실행)
- 루트 삭제 후 남은 파일들이 서브프로젝트 동작에 영향 없는지 확인 (import 경로 등에서 루트 파일 참조 없는지 grep)
- 배포 후 실제 URL 접속 확인은 사용자가 Vercel 대시보드 설정 완료한 뒤 별도로 진행
