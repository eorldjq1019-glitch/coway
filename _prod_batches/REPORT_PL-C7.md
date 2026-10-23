# PL-C7 작업 완료 보고서

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/client/src/store/sections/HomeHeroSection.c7.test.tsx` (신규 작성, 89줄 <= 200줄)
- `customer-home/client/src/store/sections/homeTopTexts.ts` (수정 완료, 31줄 <= 200줄)
- `customer-home/client/src/store/sections/HomeHeroSection.tsx` (수정 완료, 157줄 <= 200줄)
- `partners-recruiting/client/src/components/HeroCta.c7.test.tsx` (신규 작성, 90줄 <= 200줄)
- `partners-recruiting/client/src/components/HeroScrollSequence.tsx` (수정 완료, 198줄 <= 200줄)
- `partners-recruiting/client/src/components/HeroCollage.tsx` (수정 완료, 167줄 <= 200줄)
- `partners-recruiting/client/src/components/HeroCollage.test.tsx` (수정 완료, 78줄 <= 200줄)
- `partners-recruiting/client/src/pages/Home.test.tsx` (수정 완료, 159줄 <= 200줄)
- `_prod_batches/REPORT_PL-C7.md` (본 보고서)

## 2. 주요 판단 사항
- **BOM 및 한글 인코딩 방어**:
  모든 파일 편집 및 신규 파일 작성을 파일 도구(`write_file`, `edit_file`) 및 Node.js 직접 호출로 수행하여 BOM(0xEFBBBF) 및 깨진 문자(`??`) 발생을 원천 방지하였습니다.
- **최소 수정 및 단일 책임 준수**:
  - `homeTopTexts.ts`에 `heroApply: "내 가전제품"` 키를 추가하고 `HomeHeroSection.tsx`의 두 CTA 버튼에만 적용했습니다. 기존 `rentalApply: "렌탈 신청"` 값 및 `HomeBestCard` 등 타 컴포넌트는 온전히 유지했습니다.
  - `HeroScrollSequence.tsx`와 `HeroCollage.tsx`의 `#hero-cta` 기본 문구를 "내가 신청하고 수수료 받아가자"로 변경하고, 최소 터치 영역 기준(44px) 충족을 위해 `min-h-[44px] whitespace-nowrap` 클래스를 추가했습니다.
  - 기존 테스트의 기대값을 새 문구에 맞게 갱신하여 단언 무결성을 유지했습니다.

## 3. verify 명령 실제 실행 결과 및 exit code
지침에 따라 QA 레인 포트 충돌 방지를 위해 하네스 대신 tsc와 변경/신규 vitest 시험 파일 실행:

### (1) customer-home
```
$ cd customer-home; npx tsc --noEmit -p .; npx vitest run client/src/store/sections/HomeHeroSection.c7.test.tsx --testTimeout=20000
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v4.1.11 C:/tmp/plc7/customer-home


 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  13:54:39
   Duration  1.81s (transform 301ms, setup 69ms, import 494ms, tests 207ms, environment 875ms)
(exit code: 0)
```

### (2) partners-recruiting
```
$ cd partners-recruiting; npm run check; npx vitest run client/src/components/HeroCta.c7.test.tsx client/src/components/HeroCollage.test.tsx client/src/pages/Home.test.tsx --testTimeout=20000
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v4.1.11 C:/tmp/plc7/partners-recruiting

(node:8168) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)

 Test Files  3 passed (3)
      Tests  16 passed (16)
   Start at  13:54:53
   Duration  2.49s (transform 651ms, setup 83ms, import 2.29s, tests 1.07s, environment 2.47s)
(exit code: 0)
```

## 4. 커밋 이력
- `9bcd298` feat(coway): PL-C7-1 첫 화면 주 버튼 문구 및 최소 높이 테스트 작성
- `44114eb` feat(coway): PL-C7-2 고객 사이트 첫 화면 주 버튼 문구 내 가전제품 적용
- `dbbfcc9` feat(coway): PL-C7-3 세컨드잡 주 버튼 문구 및 최소 높이 44px 적용

## 5. 미처리 및 범위 밖 항목
- 처리하지 못한 항목: 없음 (100% 완료)
- 범위 밖이라 안 고친 발견 사항: 없음
