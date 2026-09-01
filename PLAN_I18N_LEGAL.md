---
intent: 법적 문구 6개를 7개 언어로 반영하고 준거법 조항을 화면에 연결한다
risk: high
owns:
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/ms.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/zh.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/components/home/ConsultDialog.tsx
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 법적 문구 다국어 반영 (`legal.*`)

> **번역문은 이미 아래에 작성돼 있다. 새로 번역하지 마라.**
> 아래 표의 문자열을 **그대로 복사해 넣는 것**이 이 작업의 전부다.
> 번역기를 돌리거나 표현을 다듬지 마라. 법적 효력이 있는 문구다.

---

## 1. 먼저 — 중복 키 정리

`legal.governingLaw` 와 `legal.governingLawNotice` 가 사실상 같은 내용이다.
**`legal.governingLawNotice` 를 8개 언어 파일 전부에서 삭제**하고 `legal.governingLaw` 만 남긴다.
(둘 다 현재 화면에 연결돼 있지 않아 삭제해도 깨지는 곳이 없다 — grep 으로 확인함)

## 2. 준거법 조항을 화면에 연결한다

`legal.governingLaw` 는 키만 있고 **어디에도 표시되지 않는다.** 그러면 아무 역할도 못 한다.

`ConsultDialog.tsx` 의 동의 체크박스 **아래**에 작은 안내문으로 노출하라
(`legal.consent.marketing` 을 렌더하는 189~198행 블록 직후).

```tsx
<p className="consult-governing-law">{t("legal.governingLaw")}</p>
```

**이 조항이 번역 오류에 대한 유일한 안전장치다.** 번역본과 원문이 다를 때 한국어가
우선한다는 고지가 없으면 오역이 그대로 계약 리스크가 된다. 반드시 노출되게 하라.

스타일은 기존 안내문(`※` 고지류)과 동일한 급으로. 눈에 띄게 키우지 말고, 숨기지도 마라.

---

## 3. 번역문 — 그대로 복사할 것

### `legal.governingLaw`
> ko: 본 계약은 대한민국 법령에 따릅니다. 번역본과 한국어본의 내용이 다를 경우 한국어본이 우선합니다.

| 언어 | 값 |
| :-- | :-- |
| en | This agreement is governed by the laws of the Republic of Korea. In the event of any discrepancy between this translation and the Korean original, the Korean version shall prevail. |
| ms | Perjanjian ini tertakluk kepada undang-undang Republik Korea. Sekiranya terdapat percanggahan antara terjemahan ini dan teks asal bahasa Korea, versi bahasa Korea akan diguna pakai. |
| id | Perjanjian ini tunduk pada hukum Republik Korea. Apabila terdapat perbedaan antara terjemahan ini dan teks asli bahasa Korea, versi bahasa Korea yang berlaku. |
| vi | Hợp đồng này được điều chỉnh bởi pháp luật Đại Hàn Dân Quốc. Trong trường hợp có sự khác biệt giữa bản dịch và bản gốc tiếng Hàn, bản tiếng Hàn sẽ được ưu tiên áp dụng. |
| th | ข้อตกลงนี้อยู่ภายใต้กฎหมายของสาธารณรัฐเกาหลี ในกรณีที่คำแปลนี้ขัดแย้งกับต้นฉบับภาษาเกาหลี ให้ยึดฉบับภาษาเกาหลีเป็นหลัก |
| zh | 本合约受大韩民国法律管辖。译文与韩文原文如有不一致，以韩文原文为准。 |
| ja | 本契約は大韓民国の法令に準拠します。翻訳版と韓国語原文に相違がある場合は、韓国語原文が優先します。 |

### `legal.consent.required`
> ko: [필수] 상담 접수 및 본인 확인을 위한 개인정보 수집·이용에 동의합니다.

| 언어 | 값 |
| :-- | :-- |
| en | [Required] I consent to the collection and use of my personal information for consultation intake and identity verification. |
| ms | [Wajib] Saya bersetuju dengan pengumpulan dan penggunaan maklumat peribadi saya untuk penerimaan perundingan dan pengesahan identiti. |
| id | [Wajib] Saya menyetujui pengumpulan dan penggunaan data pribadi saya untuk pendaftaran konsultasi dan verifikasi identitas. |
| vi | [Bắt buộc] Tôi đồng ý cho phép thu thập và sử dụng thông tin cá nhân để tiếp nhận tư vấn và xác minh danh tính. |
| th | [จำเป็น] ข้าพเจ้ายินยอมให้เก็บรวบรวมและใช้ข้อมูลส่วนบุคคลเพื่อการรับคำปรึกษาและการยืนยันตัวตน |
| zh | [必填] 本人同意为咨询受理及身份验证收集和使用个人信息。 |
| ja | [必須] 相談受付および本人確認のための個人情報の収集・利用に同意します。 |

### `legal.consent.marketing`
> ko: [선택] 맞춤 결합 할인 및 월별 제휴 프로모션 안내 수신에 동의합니다.

| 언어 | 값 |
| :-- | :-- |
| en | [Optional] I consent to receiving information about personalized bundle discounts and monthly partner promotions. |
| ms | [Pilihan] Saya bersetuju menerima maklumat mengenai diskaun pakej yang disesuaikan dan promosi rakan kongsi bulanan. |
| id | [Opsional] Saya menyetujui penerimaan informasi tentang diskon paket yang dipersonalisasi dan promosi mitra bulanan. |
| vi | [Tùy chọn] Tôi đồng ý nhận thông tin về ưu đãi combo cá nhân hóa và chương trình khuyến mãi đối tác hằng tháng. |
| th | [ตัวเลือก] ข้าพเจ้ายินยอมรับข้อมูลเกี่ยวกับส่วนลดแพ็กเกจเฉพาะบุคคลและโปรโมชันพันธมิตรรายเดือน |
| zh | [选填] 本人同意接收定制组合优惠及每月合作促销信息。 |
| ja | [任意] カスタム組み合わせ割引および月次提携プロモーションのご案内の受信に同意します。 |

### `legal.penalty.notice`  ⚠️ `{term}` 보존 필수
> ko: 의무사용기간 {term}개월 충족 시 위약금은 전액 소멸(0원)됩니다.

| 언어 | 값 |
| :-- | :-- |
| en | Once the mandatory usage period of {term} months is fulfilled, the early termination fee is fully waived (KRW 0). |
| ms | Setelah tempoh penggunaan wajib selama {term} bulan dipenuhi, penalti penamatan awal akan dihapuskan sepenuhnya (KRW 0). |
| id | Setelah masa penggunaan wajib selama {term} bulan terpenuhi, denda penghentian dini dihapuskan sepenuhnya (KRW 0). |
| vi | Khi hoàn thành thời hạn sử dụng bắt buộc {term} tháng, phí chấm dứt hợp đồng trước hạn được miễn hoàn toàn (0 KRW). |
| th | เมื่อครบระยะเวลาใช้งานขั้นต่ำ {term} เดือน ค่าปรับยกเลิกก่อนกำหนดจะได้รับการยกเว้นทั้งหมด (0 KRW) |
| zh | 满足 {term} 个月强制使用期后，违约金将全额免除（0 KRW）。 |
| ja | 義務使用期間 {term} ヶ月を満了した場合、違約金は全額免除（0 KRW）されます。 |

### `legal.penalty.noticeMaturity`
> ko: 약정 만기 시 위약금 없이 신제품 무상 교체 또는 소유권이 이전됩니다.

| 언어 | 값 |
| :-- | :-- |
| en | At contract maturity, you may exchange for a new product free of charge or receive ownership transfer, with no termination fee. |
| ms | Apabila kontrak matang, anda boleh menukar kepada produk baharu secara percuma atau menerima pemindahan hak milik, tanpa penalti. |
| id | Saat kontrak jatuh tempo, Anda dapat menukar dengan produk baru secara gratis atau menerima pengalihan hak milik, tanpa denda. |
| vi | Khi hợp đồng đáo hạn, bạn có thể đổi sang sản phẩm mới miễn phí hoặc được chuyển quyền sở hữu, không mất phí. |
| th | เมื่อสัญญาครบกำหนด ท่านสามารถเปลี่ยนเป็นผลิตภัณฑ์ใหม่โดยไม่มีค่าใช้จ่าย หรือรับโอนกรรมสิทธิ์ โดยไม่มีค่าปรับ |
| zh | 合约期满时，可免费更换新产品或转移所有权，无需支付违约金。 |
| ja | 契約満了時には、違約金なしで新製品への無償交換または所有権の移転が可能です。 |

### `legal.cardDiscountNotice`
> ko: ※ 제휴카드 발급 및 전월 30만원 결제 조건 충족 시 청구할인 기준 예시입니다.

| 언어 | 값 |
| :-- | :-- |
| en | * Example based on billing discount, subject to issuing a partner card and meeting the previous month's KRW 300,000 spending requirement. |
| ms | * Contoh berdasarkan diskaun bil, tertakluk kepada pengeluaran kad rakan kongsi dan pemenuhan syarat perbelanjaan KRW 300,000 bulan sebelumnya. |
| id | * Contoh berdasarkan diskon tagihan, dengan syarat penerbitan kartu mitra dan pemenuhan belanja KRW 300.000 pada bulan sebelumnya. |
| vi | * Ví dụ dựa trên ưu đãi hóa đơn, với điều kiện phát hành thẻ liên kết và đạt mức chi tiêu 300.000 KRW của tháng trước. |
| th | * ตัวอย่างอ้างอิงส่วนลดค่าบริการ โดยมีเงื่อนไขการสมัครบัตรพันธมิตรและยอดใช้จ่ายเดือนก่อนหน้า 300,000 KRW |
| zh | ※ 此为账单折扣示例，需办理合作信用卡并满足上月消费 300,000 KRW 的条件。 |
| ja | ※ 提携カードの発行および前月30万ウォン利用条件を満たした場合の請求割引基準の例です。 |

---

## 4. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 위 표의 문자열을 수정·윤문·재번역하는 것. **그대로 복사한다.**
- **하지 마라**: `legal.*` 외 다른 키 수정. 이번엔 법적 문구 6개뿐이다.
  → **단, `legal.governingLawNotice` 삭제는 해도 된다.** §1 이다.
- **하지 마라**: `ko.json` 의 한국어 원문 수정.
  → **단, `legal.governingLawNotice` 키 삭제는 `ko.json` 에서도 해도 된다.**
- **하지 마라**: `ConsultDialog.tsx` 의 동의 로직·체크박스 동작 변경.
  → **단, `legal.governingLaw` 표시용 `<p>` 한 줄 추가는 해도 된다.** §2 다.
- **하지 마라**: `git push`. 커밋까지만 한다.

---

## 5. 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **`legal.*` 키가 8개 언어에 6개씩 존재하고 `governingLaw` 중복이 없을 것**:
   ```bash
   node -e "
   for(const L of ['ko','en','ms','id','th','vi','zh','ja']){
     const d=require('./client/src/locales/'+L+'.json');
     const k=Object.keys(d).filter(x=>x.startsWith('legal.'));
     console.log(L, k.length, k.includes('legal.governingLawNotice')?'❌중복잔존':'✅');
   }"
   ```
   → 모든 언어 **6개 / ✅**

4. **🔴 `{term}` 플레이스홀더 보존**:
   ```bash
   node -e "
   for(const L of ['ko','en','ms','id','th','vi','zh','ja']){
     const v=require('./client/src/locales/'+L+'.json')['legal.penalty.notice'];
     console.log(L, /\{term\}/.test(v)?'✅':'❌ 소실', '|', v.slice(0,50));
   }"
   ```
   → 8개 언어 전부 ✅

5. **준거법 조항이 화면에 연결됐는지**:
   ```bash
   grep -n "legal.governingLaw" client/src/components/home/ConsultDialog.tsx
   ```
   → 출력이 있어야 한다.

6. `check-i18n` 미번역 키 수 보고 (현재 2,076)
7. `git status --short` → `owns` 밖 파일이 없을 것.
