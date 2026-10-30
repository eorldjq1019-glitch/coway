# REPORT PL-LT1: 세컨드잡 홈 랜딩 v2 글자 카탈로그 및 관리자 저장값 반영

- 작업 브랜치: `main`
- 관련 설계: `_prod_batches/landing_v2/LANDING_V2_DESIGN.md` 5절 (T1~T7)
- 커밋 메시지: `feat(coway): PL-LT1 랜딩 글자 카탈로그·관리자 저장값 반영`

## 1. 카탈로그 통계
- 총 항목 수: **87개** (최소 요구 40개 충족)
- 섹션별 항목 수:
  - 히어로: 7개
  - 하는 일: 18개
  - 소개 제품: 4개
  - 진행 단계: 11개
  - 비교 안내: 11개
  - 부업 비교표: 3개
  - 유의사항: 7개
  - 하단 바: 2개
  - 수입 계산기: 7개
  - 활동 후기: 2개
  - 자주 묻는 질문: 2개
  - 신청 안내: 7개
  - 문의 시트: 6개

## 2. 컴포넌트별 교체 자리 수
- `LandingHero.tsx`: 7개 자리 교체
- `LandingWhat.tsx`: 22개 자리 교체
- `LandingSteps.tsx`: 10개 자리 교체
- `LandingVs.tsx`: 8개 자리 교체
- `LandingCompare.tsx`: 3개 자리 교체
- `LandingFine.tsx`: 7개 자리 교체
- `LandingBar.tsx`: 2개 자리 교체
- `LandingCalc.tsx`: 7개 자리 교체
- `LandingReviews.tsx`: 2개 자리 교체
- `LandingFaq.tsx`: 2개 자리 교체
- `LandingApply.tsx`: 7개 자리 교체
- `InquirySheet.tsx`: 6개 자리 교체 (로직 줄 유지, 169줄로 200줄 래칫 준수)

## 3. 카탈로그에 넣지 않은 글자 목록 및 제외 이유
- 첫 화면 윗줄·제목·설명 (`DEFAULT_HERO_EYEBROW`, `DEFAULT_HERO_HEADLINE`, `DEFAULT_HERO_STAT_LINE`): 이미 운영 중인 `heroCopy`(`heroEyebrow/heroHeadline/heroStatLine`) 키 체계 유지 (T5 준수).
- 장식 글자 (`RENTAL KING`): 순수 배경 장식 및 아트 텍스트.
- 단가/수수료 계산 결과값: 실시간 동적 계산 값 (T7 준수).
- 후기 목록 (`testimonial`), FAQ 데이터 (`faq`): 관리자 CMS 콘텐츠 테이블에서 공급 (T7 준수).
- 연락 방법 목록 (`applyContactMethods`): 관리자 사이트 설정에서 동적 제어 (T7 준수).
- 사업자 정보 (`businessInfo`): 관리자 사이트 설정 연동 (T7 준수).
- 접근성 전용 `aria-*` 레이블.

## 4. 검증 결과 (`verify`)
실행 명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`
종료 코드: `exit 0`

### Verify 실행 끝 30줄
```text
../dist/public/assets/Strength-BlrV8H1w.js                7.17 kB │ gzip:   3.19 kB
../dist/public/assets/vendor-primitives-DPlbQ-Ek.js       7.40 kB │ gzip:   2.97 kB
../dist/public/assets/PartnerTools-DpO_HXFu.js           13.18 kB │ gzip:   4.90 kB
../dist/public/assets/Apply-BGEFjnZQ.js                  13.97 kB │ gzip:   5.46 kB
../dist/public/assets/index-C5WKJd0P.js                  23.88 kB │ gzip:   8.46 kB
../dist/public/assets/vendor-data-DnTHGcKq.js            98.36 kB │ gzip:  27.17 kB
../dist/public/assets/Home-CCNb8s87.js                   99.40 kB │ gzip:  30.96 kB
../dist/public/assets/CampaignLanding-CWiKsfhu.js       156.67 kB │ gzip:  28.91 kB
../dist/public/assets/vendor-BO63fL4O.js                394.14 kB │ gzip: 125.03 kB
✓ built in 4.69s

  server-dist\index.js  102.7kb

Done in 18ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
