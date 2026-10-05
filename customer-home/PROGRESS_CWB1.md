# PROGRESS CWB1 — 작업 경과 및 검증 보고서

## 1. 항목별 바꾼 파일 및 줄 번호

1. **방문 분석 켜기**
   - `customer-home/client/src/main.tsx:14` (initTrack import), `customer-home/client/src/main.tsx:148` (initTrack("customer") 호출)
   - `customer-home/client/src/App.tsx:1-6` (useEffect, useLocation, track import), `customer-home/client/src/App.tsx:135-141` (page_view tracking useEffect)

2. **/promo 링크 미리보기 (카톡/검색엔진 정적 HTML)**
   - `customer-home/scripts/build-i18n-shells.mjs:170-194` (promo/index.html 생성 및 메타 태그 치환)
   - `customer-home/vercel.json:67-74` (/promo, /promo/ rewrite 규칙 추가)
   - `customer-home/scripts/build-i18n-shells.test.mjs:1-6,179-195` (테스트 러너 호환 import 및 test (f) 추가)

3. **푸터 약관 링크 다국어**
   - `customer-home/client/src/components/home/SiteFooter.tsx:5` (ShieldCheck import 제거), `customer-home/client/src/components/home/SiteFooter.tsx:59-70` (t("footer.privacy"), t("footer.terms") 적용 및 ShieldCheck 아이콘 제거)

4. **프로모 가격 각주**
   - `customer-home/client/src/components/promo/PromoProducts.tsx:118` (promo.priceNote 문단 추가)
   - `customer-home/client/src/locales/{ko,en,ja,zh,ms,th,id,vi}.json:1558` (promo.priceNote 번역 추가)

5. **관리자 가격 수정 즉시 반영**
   - `customer-home/server/_core/app.ts:184-189` (products.published 단독/혼합 배치 시 s-maxage=5, stale-while-revalidate=10 적용)
   - `customer-home/server/db/catalogCache.ts:7,13` (MEMORY_CACHE_TTL_MS = 5_000)
   - `customer-home/server/cacheHeaders.test.ts:49-50,72-81` (products.published 5초 단언 및 혼합 배치 테스트 4 추가)
   - 캐시 지연 안내: 최대 지연 ≈ 5+10초 + 브라우저 쿼리 30초(새로고침하면 즉시)

6. **옛 상담 기록 삭제 스크립트**
   - `customer-home/server/db/legacyConsultationDeletePlan.ts:1-18` (planLegacyDelete 순수 함수 구현)
   - `customer-home/server/db/legacyConsultationDeletePlan.test.ts:1-26` (빈 배열, 2건, 중복, 11건 TOO_MANY 단언 테스트)
   - `customer-home/scripts/delete-legacy-consultations.ts:1-135` (인증/옵션 파싱/dry-run/batch delete 스크립트)

## 2. 추가한 로케일 키

- `promo.priceNote`
  - ko: `"표시 금액은 월 렌탈료 기준이며 약정 기간 등 조건에 따라 달라질 수 있습니다. 혜택 조건과 정확한 금액은 상담 시 안내해 드립니다."`
  - en: `"The displayed amount is based on the monthly rental fee and may vary depending on conditions such as the contract period. Benefit conditions and exact amounts will be provided during consultation."`
  - ja: `"表示金額は月額レンタル料基準であり、契約期間などの条件によって異なる場合があります。特典条件と正確な金額はご相談時にご案内いたします。"`
  - zh: `"显示金额基于每月租金，可能会根据合同期等条件有所不同。优惠条件和准确金额将在咨询时提供。"`
  - ms: `"Jumlah yang dipaparkan adalah berdasarkan yuran sewaan bulanan dan mungkin berbeza bergantung kepada syarat seperti tempoh kontrak. Syarat faedah dan jumlah tepat akan dimaklumkan semasa sesi perundingan."`
  - th: `"จำนวนเงินที่แสดงเป็นค่าเช่ารายเดือน และอาจแตกต่างกันไปตามเงื่อนไข เช่น ระยะเวลาสัญญา เงื่อนไขสิทธิประโยชน์และจำนวนเงินที่แน่นอนจะแจ้งให้ทราบระหว่างการปรึกษา"`
  - id: `"Jumlah yang ditampilkan didasarkan pada biaya sewa bulanan dan dapat bervariasi tergantung pada ketentuan seperti periode kontrak. Ketentuan manfaat dan jumlah pastinya akan diinformasikan saat konsultasi."`
  - vi: `"Số tiền hiển thị dựa trên phí thuê hàng tháng và có thể thay đổi tùy theo các điều kiện như thời hạn hợp đồng. Điều kiện ưu đãi và số tiền chính xác sẽ được hướng dẫn khi tư vấn."`

## 3. 파일별 줄 수 (200줄 원칙 준수 확인)

- `customer-home/client/src/main.tsx`: 157줄 (OK <= 200)
- `customer-home/client/src/App.tsx`: 159줄 (OK <= 200)
- `customer-home/scripts/build-i18n-shells.mjs`: 197줄 (OK <= 200)
- `customer-home/scripts/build-i18n-shells.test.mjs`: 196줄 (OK <= 200)
- `customer-home/vercel.json`: 79줄 (OK <= 200)
- `customer-home/client/src/components/home/SiteFooter.tsx`: 87줄 (OK <= 200)
- `customer-home/client/src/components/promo/PromoProducts.tsx`: 123줄 (OK <= 200)
- `customer-home/server/_core/app.ts`: 196줄 (OK <= 200)
- `customer-home/server/cacheHeaders.test.ts`: 84줄 (OK <= 200)
- `customer-home/server/db/catalogCache.ts`: 91줄 (OK <= 200)
- `customer-home/server/db/legacyConsultationDeletePlan.ts`: 18줄 (OK <= 200)
- `customer-home/server/db/legacyConsultationDeletePlan.test.ts`: 26줄 (OK <= 200)
- `customer-home/scripts/delete-legacy-consultations.ts`: 135줄 (OK <= 200)

## 4. verify 끝 10줄

```
✔ (a) escapeHtml escapes special characters and snapshot XSS payload appears only as escaped entity (23.2169ms)
✔ (b) default snapshot produces HTML with zero occurrences of dummy business info (123-45-67890) (20.9653ms)
✔ (d) Product JSON-LD script contains data-static-products="true" attribute (19.7235ms)
✔ (e) schema.org UnitPriceSpecification for registrationFee and installFee (32.2919ms)
✔ (f) /promo shell has promo metadata and does not alter root index.html title (20.6086ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 231.7381
```
