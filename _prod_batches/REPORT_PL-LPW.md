# REPORT_PL-LPW: 랜딩 v2 연결 + 기본 첫 화면 문구 통일

## 1. 개요
- **작업명**: PL-LPW (랜딩 v2 마무리 및 기본 첫 화면 문구 통일)
- **작업 일시**: 2026-10-30
- **상태**: PASS (모든 게이트 및 검증 100% 완료)

## 2. owns 대조 및 수정한 파일 목록
계약(PLAN.md)의 `owns`에 지정된 파일만 정확히 생성 및 수정되었습니다:
- `partners-recruiting/client/src/pages/Home.tsx` (수정)
- `partners-recruiting/client/src/pages/Home.test.tsx` (수정)
- `partners-recruiting/client/src/pages/Home.faq.test.tsx` (수정)
- `partners-recruiting/client/src/components/landing/LandingHero.tsx` (수정)
- `partners-recruiting/client/src/components/landing/lp1.shell.test.tsx` (수정)
- `partners-recruiting/client/src/components/landing/lpw.wiring.test.tsx` (신규)
- `partners-recruiting/client/src/components/heroCopy.ts` (수정)
- `partners-recruiting/client/src/components/heroCopy.test.ts` (수정)
- `partners-recruiting/client/src/components/useHeroCopy.test.ts` (기본값 변경 연동 유지)
- `partners-recruiting/client/src/components/HeroCollage.test.tsx` (수정)
- `partners-recruiting/client/src/components/HeroCta.c7.test.tsx` (수정)
- `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` (수정)
- `partners-recruiting/client/src/components/hk3.test.tsx` (수정)
- `partners-recruiting/client/src/components/px2.test.tsx` (수정)
- `customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx` (수정)
- `customer-home/client/src/components/admin/lpw.heroCopyCard.test.tsx` (신규)
- `customer-home/scripts/ds/clear-hero-copy.mjs` (신규)
- `customer-home/scripts/ds/clear-hero-copy.test.mjs` (신규)
- `_prod_batches/REPORT_PL-LPW.md` (본 보고서)

## 3. 핵심 변경 사항
1. **Home.tsx 원본 순서 연결**:
   - `LandingHeader` → `main` (`LandingHero`, `LandingWhat`, `LandingSteps`, `LandingVs`, `LandingCalc`, `LandingCompare`, `LandingReviews`, `LandingFaq`, `LandingApply`, `LandingFine`) → `LandingFooter` → `LandingBar` → `InquirySheet`
   - `LandingCalc` (단가 없음 시 숨김) 및 `LandingReviews` (후기 0건 시 숨김) 조건에 따른 헤더/푸터 링크 동적 숨김 연동.
   - 각 섹션(히어로, 계산기, 신청 섹션, 하단 바)의 `onInquiry` 시트 열기 연결 및 카카오톡 선택 연동.
2. **세컨드잡 기본 첫 화면 문구 통일 (`heroCopy.ts`)**:
   - 윗줄(`DEFAULT_HERO_EYEBROW`): `가전렌탈 세컨드잡`
   - 큰 제목(`DEFAULT_HERO_HEADLINE`): `약정 끝난 정수기,\n소개만 해도 수수료.`
   - 아랫줄(`DEFAULT_HERO_STAT_LINE`): `내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요.`
3. **관리자 카드 (`AdminPartnerHeroCopyCard.tsx`)**:
   - 새 기본 문구 적용 및 위치 설명 라벨 추가: 윗줄 "(로고 옆 작은 글자)", 큰 제목 "(Enter 로 줄을 나누면 둘째 줄은 금색)", 아랫줄 "(제목 아래 설명 문장)".
   - 다국어 TSX 리터럴 기준치(2073건) 준수.
4. **운영 DB 첫 화면 문구 초기화 스크립트 (`clear-hero-copy.mjs`)**:
   - `assertProdProject` 기반 안전 가드 및 `--apply --allow-prod` 시에만 정확히 3개 키(`heroEyebrow`, `heroHeadline`, `heroStatLine`)를 빈 문자열로 초기화.

## 4. expect 단언 개수 전·후 대조 (단언 삭제·약화 없음)
- `partners-recruiting/client/src/components/heroCopy.test.ts`: before=24, after=24
- `partners-recruiting/client/src/components/useHeroCopy.test.ts`: before=29, after=29
- `partners-recruiting/client/src/components/HeroCollage.test.tsx`: before=12, after=12
- `partners-recruiting/client/src/components/HeroCta.c7.test.tsx`: before=8, after=8
- `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx`: before=39, after=39
- `partners-recruiting/client/src/components/hk3.test.tsx`: before=15, after=15
- `partners-recruiting/client/src/components/px2.test.tsx`: before=6, after=6

## 5. 옛 문구 grep 검사 결과 (0건 확인)
명령: `grep -rn "0원으로 시작하는\|상담만 연결해도\|코웨이 공식 세컨드잡" partners-recruiting/client/src customer-home/client/src --include=*.ts --include=*.tsx`
결과: **0줄** (완전 제거 및 새 기본 문구 통일 완료)

## 6. Verify 실행 결과
1. **partners-recruiting 검증**:
   - `npm run check`: exit 0
   - `npm run harness`: exit 0 (11/11 PASS)
   - `npm test`: exit 0 (137 test files passed, 674 tests passed)
   - `npm run build`: exit 0
2. **customer-home 검증**:
   - `npm run check`: exit 0
   - `node --test scripts/ds/clear-hero-copy.test.mjs`: exit 0 (4 tests passed)
   - `npm run harness`: exit 0 (63/63 PASS, `HARNESS_SKIP_FACTS=1`)
