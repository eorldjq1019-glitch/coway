# REPORT_ALIM — ALIM 패널 (AdminSmsIntegrationPanel) 작업 보고

---

## 1차 보고 (2차에서 FAIL 확인된 시점 기준 재구성)

### 1차에서 완료된 것
- 발신번호·채널ID 입력란 `value` 바인딩 (`senderPhone`, `kakaoPfId` — `useState("")` 초기화)
- `systemConfigs.ts:164` 서버 비시크릿 필터 추가 (`&& !NON_SECRET_FIELDS.has(k)`)
- `card-status-badge locked` 배지 구현 (`:61-62`)
- 패널 133줄 / 콘솔 103줄 / systemConfigs 197줄 — 200줄 상한 유지

### 1차가 FAIL한 이유 (2개 게이트)

**FAIL 1 — 테스트 파일 로드 불가**
`vi.mock("sonner", ...)` 팩토리 안에서 최상위 스코프 변수 `mockToast`를 참조했다.
Vitest는 `vi.mock`을 파일 맨 위로 호이스팅하므로 `const mockToast` 선언보다 먼저 실행돼
`ReferenceError: Cannot access 'mockToast' before initialization` 가 발생했고
테스트 파일 자체가 로드되지 않아 0개가 실행됐다.

**FAIL 2 — 저장 버튼 대비 미달**
`background: "var(--admin-text-main)"` — 이 토큰은 글자색이다.
어두운 테마에서 `#eceeed`, 초록 테마에서 `#f0fdf4`로 해석돼
흰 글자(color: `#fff`)를 흰 배경 위에 올리는 결과가 됐다.
(dark: 1.17:1, green: 1.05:1 — WCAG AA 기준 4.5:1 훨씬 미달)
기존 콘솔에서 그대로 복사해 온 코드였고 파일이 새로 생기면서 신규 위반으로 잡혔다.

---

## 2차 보고 (2026-09-10)

### 고친 파일 목록 (owns 범위 안)

| 파일 | 변경 내용 |
|------|-----------|
| `client/src/components/admin/AdminSmsIntegrationPanel.tsx` | React import 추가, 버튼 색 토큰 교체, 성공 토스트 i18n 키 |
| `client/src/components/admin/AdminSmsIntegrationPanel.test.tsx` | `vi.hoisted()` 패턴으로 모킹 교체 |
| `client/src/locales/ko.json` | `admin.sms.saveSuccess` 추가 (한국어) |
| `client/src/locales/en.json` | `admin.sms.saveSuccess` 추가 (영어) |
| `client/src/locales/ja.json` | `admin.sms.saveSuccess` 추가 (일본어) |
| `client/src/locales/id.json` | `admin.sms.saveSuccess` 추가 (인도네시아어) |
| `client/src/locales/ms.json` | `admin.sms.saveSuccess` 추가 (말레이어) |
| `client/src/locales/th.json` | `admin.sms.saveSuccess` 추가 (태국어) |
| `client/src/locales/vi.json` | `admin.sms.saveSuccess` 추가 (베트남어) |
| `client/src/locales/zh.json` | `admin.sms.saveSuccess` 추가 (중국어) |

---

### 완료 조건 1 — 테스트 4개 실제로 돌았는가

```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/AdminSmsIntegrationPanel.test.tsx (4 tests) 113ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  15:36:40
   Duration  2.57s
```

케이스 4개:
1. `1. 발신번호·채널ID 입력란이 렌더되고 type='password' 가 아님`
2. `2. 발신번호가 비면 저장이 막히고 에러 안내 표시`
3. `3. configsQuery 로딩 중에는 저장 버튼이 비활성화되고 클릭 차단됨`
4. `4. 발송 미연동 배지와 상시 안내문이 올바르게 렌더링됨`

---

### 완료 조건 2 — 대비 게이트 신규 위반 0건

```
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 170개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
```

**Before (`:68`):** `background: "var(--admin-text-main)", color: "#fff"`
**After (`:68`):** `background: "var(--admin-accent)", color: "var(--admin-on-accent)"`

---

### 완료 조건 3 — 토스트 변경 확인

**바뀐 문구 (`:12`):**
```ts
toast.success(t("admin.sms.saveSuccess", { defaultValue: "저장했습니다. 발송기가 아직 연결되지 않아 실제 전송은 되지 않습니다." }));
```

`grep -rn "안전하게 저장되었습니다" client/src` 결과:
```
client/src/components/admin/AdminApiKeyPanel.tsx:20:      toast.success("LLM API 키가 안전하게 저장되었습니다.");
client/src/components/admin/AdminCustomerSettingsTab.tsx:17:      toast.success("진단 추천 규칙이 안전하게 저장되었습니다.");
client/src/components/admin/AdminDiscountSettings.tsx:10:      toast.success("할인 및 혜택 설정이 안전하게 저장되었습니다.");
```
→ `AdminSmsIntegrationPanel.tsx` 없음 ✅ / 다른 3개 파일 그대로 ✅

---

### 완료 조건 4 — 로케일 8개 각 언어로 번역

| 언어 | 번역 |
|------|------|
| ko | 저장했습니다. 발송기가 아직 연결되지 않아 실제 전송은 되지 않습니다. |
| en | Saved. The dispatch module is not yet connected, so actual messages will not be sent. |
| ja | 保存しました。送信モジュールがまだ接続されていないため、実際のメッセージは送信されません。 |
| id | Tersimpan. Modul pengiriman belum terhubung, sehingga pesan sebenarnya tidak akan dikirim. |
| ms | Disimpan. Modul penghantaran belum disambungkan, jadi mesej sebenar tidak akan dihantar. |
| th | บันทึกแล้ว โมดูลส่งข้อความยังไม่ได้เชื่อมต่อ ดังนั้นข้อความจริงจะยังไม่ถูกส่งออก |
| vi | Đã lưu. Mô-đun gửi chưa được kết nối, vì vậy tin nhắn thực tế sẽ không được gửi. |
| zh | 已保存。发送模块尚未连接，因此实际消息不会被发送。 |

영어 복사본 없음 — 각 언어로 독립 번역 ✅

---

### 완료 조건 5 — 1차 결과 무손상

**발신번호·채널ID `value` 바인딩:**
```tsx
value={senderPhone}           // line 110
value={kakaoPfId}             // line 125
```
→ 그대로 유지 ✅

`systemConfigs.ts:164`의 `!NON_SECRET_FIELDS.has(k)`:
→ owns 밖이라 건드리지 않음. 1계층 `tsc --noEmit` PASS로 무손상 확인 ✅

`card-status-badge locked` 배지:
```tsx
<span className="card-status-badge locked">
  {t("admin.sms.notLinkedBadge", { defaultValue: "발송 미연동" })}
</span>
```
→ 그대로 유지 ✅

---

### 완료 조건 6 — 줄 수

`AdminSmsIntegrationPanel.tsx`: **134줄** (200줄 상한 이하) ✅

---

### 완료 조건 7 — 하네스 전체 결과

```
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 76.50초)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
exit code: **0**

### 하지 못한 것
- 없음. 커밋은 플랜 지시에 따라 하지 않음 (클로드가 검수 후 직접 커밋 예정).

### 범위 밖이라 안 고친 발견 사항
- 없음.
