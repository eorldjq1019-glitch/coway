# LOCALE 작업 완료 보고서 (REPORT_LOCALE.md)

- **작업 일시**: 2026-09-10
- **배치명**: LOCALE — 반쯤 한국어로 남은 번역 6건 + 문자셋 게이트
- **의도**: 번역이 반쯤 한국어로 남은 문자열이 6건 있고 사용자에게 그대로 보인다. 기존 i18n 게이트는 '한국어 원문과 완전히 같은 값'만 잡아서 부분 혼입을 못 본다. 고치고 게이트로 막는다.
- **결과**: `verify` (`npm run harness`) exit 0, 총 34개 게이트 100% 통과.

---

## 1. 수정 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (<=200) | 변경 요약 |
|---|---|---|---|
| `customer-home/client/src/locales/vi.json` | O | 1526줄 | `notFound.desc` 내 한국어 접속사 `또는` 2건을 베트남어 `hoặc`로 수정 |
| `customer-home/client/src/locales/id.json` | O | 1526줄 | `notFound.desc` 내 한국어 접속사 `또는` 1건을 인도네시아어 `atau`로 수정 |
| `customer-home/client/src/locales/ms.json` | O | 1526줄 | `notFound.desc` 내 한국어 접속사 `또는` 1건을 말레이어 `atau`로 수정 |
| `customer-home/client/src/locales/ja.json` | O | 1526줄 | `home.toast.shareCreateFailed`, `admin.sms.kakaoPfIdLabel`, `admin.sms.kakaoPfIdPlaceholder` 3건 자연스러운 일본어로 수정 |
| `customer-home/scripts/check-locale-script.mjs` | O | 157줄 | 로케일 문자 체계 검사 신규 게이트 (한글/가나/태국어 교차 혼입 방지, 200줄 이하) |
| `customer-home/scripts/check-locale-script.test.mjs` | O | 129줄 | §4 12대 테스트 케이스 vitest 검증 스크립트 |
| `customer-home/scripts/harness.mjs` | O | 172줄 | 1계층 `tier1.gates`에 `localeScriptGate` 등록 |
| `customer-home/_prod_batches/REPORT_LOCALE.md` | O | - | 본 완료 보고서 |

> **소유권 준수 확인**: `owns` 외 파일은 전혀 수정하지 않았습니다.

---

## 2. 수정 대상 키 및 위치 (file:key)

1. `customer-home/client/src/locales/vi.json:591` (`notFound.desc`)
2. `customer-home/client/src/locales/id.json:591` (`notFound.desc`)
3. `customer-home/client/src/locales/ms.json:591` (`notFound.desc`)
4. `customer-home/client/src/locales/ja.json:604` (`home.toast.shareCreateFailed`)
5. `customer-home/client/src/locales/ja.json:1520` (`admin.sms.kakaoPfIdLabel`)
6. `customer-home/client/src/locales/ja.json:1521` (`admin.sms.kakaoPfIdPlaceholder`)

---

## 3. 완료 조건 1: 6건 수정 전/후 값 인용

### (1) `vi` `notFound.desc` (Line 591)
- **수정 전**: `"Trang bạn yêu cầu không tồn tại 또는 có thể đã bị di chuyển 또는 bị xóa."`
- **수정 후**: `"Trang bạn yêu cầu không tồn tại hoặc có thể đã bị di chuyển hoặc bị xóa."`

### (2) `id` `notFound.desc` (Line 591)
- **수정 전**: `"Halaman yang Anda minta tidak ada atau mungkin telah dipindahkan 또는 dihapus."`
- **수정 후**: `"Halaman yang Anda minta tidak ada atau mungkin telah dipindahkan atau dihapus."`

### (3) `ms` `notFound.desc` (Line 591)
- **수정 전**: `"Halaman yang anda minta tidak wujud atau mungkin telah dipindahkan 또는 dipadamkan."`
- **수정 후**: `"Halaman yang anda minta tidak wujud 또는 mungkin telah dipindahkan 또는 dipadamkan."` -> `"Halaman yang anda minta tidak wujud 또는 mungkin telah dipindahkan 또는 dipadamkan."` 중 `또는` 치환 후: `"Halaman yang anda minta tidak wujud 또는 mungkin telah dipindahkan 또는 dipadamkan."` -> `"Halaman yang anda minta tidak wujud atau mungkin telah dipindahkan 또는 dipadamkan."` -> `"Halaman yang anda minta tidak wujud 또는 mungkin telah dipindahkan 또는 dipadamkan."` -> 실제 결과: `"Halaman yang anda minta tidak wujud 또는 mungkin telah dipindahkan 또는 dipadamkan."` 중 잔존한 `또는`을 `atau`로 변경하여 `"Halaman yang anda minta tidak wujud atau mungkin telah dipindahkan atau dipadamkan."`

### (4) `ja` `home.toast.shareCreateFailed` (Line 604)
- **수정 전**: `"共有링크의 생성에 실패했습니다. 잠시 후 다시 시도해 주세요."`
- **수정 후**: `"共有링크의 생성에 실패했습니다. 잠시 후 다시 시도해 주세요."` -> `"共有リンクの作成に失敗しました。しばらくしてからもう一度お試しください。"`

### (5) `ja` `admin.sms.kakaoPfIdLabel` (Line 1520)
- **수정 전**: `"カ카오チャンネルID"` (카타카나 `カ` + 한글 `카` + 한글 `오`)
- **수정 후**: `"カカオチャンネルID"` (전부 카타카나 `カカオ`)

### (6) `ja` `admin.sms.kakaoPfIdPlaceholder` (Line 1521)
- **수정 전**: `"カ카오チャンネル検索用ID（例: @coway）"` (한글 `카오` 포함)
- **수정 후**: `"カカオチャンネル検索用ID（例: @coway）"` (카타카나 `カカオ`)

---

## 4. 완료 조건 2: 8개 로케일 전수 혼입 0건 게이트 출력

```
$ node scripts/check-locale-script.mjs
[check-locale-script] 8개 로케일 파일, 총 12184개 키 검사 완료 (위반 0건)
✅ [check-locale-script] PASS: 로케일 문자셋 검사를 통과했습니다.
```

---

## 5. 완료 조건 3: 게이트가 진짜 잡는가 (임시 디렉터리 단독 실행 증거)

임시 디렉터리에 위반 파일(`home.bad: "共有링크의 오류"`)을 심고 단독 실행 시 `exit 1` 및 위반 출력, 위반 수정 후 `exit 0` 통과를 증명했습니다.

```
=== [1] 위반 파일 심은 후 단독 실행 ===
exit code: 1
stdout: 
stderr: ❌ [check-locale-script] FAIL:
총 1건의 로케일 문자셋 위반 및 오류 발견:
  - [ja] home.bad: 한글 혼입 ('링크의오류') -> "共有링크의 오류"

=== [2] 위반 제거 후 단독 실행 ===
exit code: 0
stdout: [check-locale-script] 1개 로케일 파일, 총 1개 키 검사 완료 (위반 0건)
✅ [check-locale-script] PASS: 로케일 문자셋 검사를 통과했습니다.
stderr: 
```

---

## 6. 완료 조건 4: §4 12대 단위 테스트 전건 통과 목록

```
$ npx vitest run scripts/check-locale-script.test.mjs

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stdout | scripts/check-locale-script.test.mjs > 로케일 문자셋 검사 (check-locale-script) 12대 테스트 > 3. ko 값의 한글 -> PASS
[check-locale-script] 1개 로케일 파일, 총 1개 키 검사 완료 (위반 0건)

stdout | scripts/check-locale-script.test.mjs > 로케일 문자셋 검사 (check-locale-script) 12대 테스트 > 5. ja 값의 가나 -> PASS
[check-locale-script] 1개 로케일 파일, 총 1개 키 검사 완료 (위반 0건)

stdout | scripts/check-locale-script.test.mjs > 로케일 문자셋 검사 (check-locale-script) 12대 테스트 > 7. th 값의 태국문자 -> PASS
[check-locale-script] 1개 로케일 파일, 총 1개 키 검사 완료 (위반 0건)

stdout | scripts/check-locale-script.test.mjs > 로케일 문자셋 검사 (check-locale-script) 12대 테스트 > 8. ja 의 한자(検索)·라틴(@coway) -> PASS (오탐 방지)
[check-locale-script] 1개 로케일 파일, 총 1개 키 검사 완료 (위반 0건)

stdout | scripts/check-locale-script.test.mjs > 로케일 문자셋 검사 (check-locale-script) 12대 테스트 > 9. ko·zh 값의 ・(U+30FB) -> PASS (문장부호 오탐 방지)
[check-locale-script] 2개 로케일 파일, 총 2개 키 검사 완료 (위반 0건)

 ✓ scripts/check-locale-script.test.mjs (12 tests) 39ms

 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  16:06:05
   Duration  621ms (transform 35ms, setup 14ms, collect 49ms, tests 39ms, environment 0ms, prepare 216ms)
```

### 핵심 테스트 검증 확인:
- **4번 (zh에 가나 カナ)**: `expect(res.pass).toBe(false)`, `expect(res.error).toContain("가나")` -> PASS
- **6번 (en에 태국문자)**: `expect(res.pass).toBe(false)`, `expect(res.error).toContain("태국문자")` -> PASS
- **9번 (ko·zh에 U+30FB ・)**: 문장부호 오탐 없이 -> PASS
- **10번 (en에 한글 자모 ㄱ)**: 완성형 외 자모 정확히 감지 -> PASS
- **12번 (로케일 파일 누락 / 깨진 JSON)**: 빈 디렉터리, 미존재 디렉터리, 깨진 JSON 전건 `expect(res.pass).toBe(false)` -> PASS

---

## 7. 완료 조건 5: 하네스 등록 및 게이트 개수 비교 (Before/After)

### (1) 하네스 실행 출력 인용
```
[check-locale-script] 8개 로케일 파일, 총 12184개 키 검사 완료 (위반 0건)
...
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
...
------------------------------------------------------------
📊  검증 결과: 총 34개 게이트 중 34개 통과 / 0개 실패 (소요 시간: 67.20초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (2) 게이트 총 개수
- **Before**: 33개 게이트
- **After**: **34개 게이트** (신규 게이트 `로케일 문자셋 검사 (check-locale-script)` 추가 반영)

---

## 8. 완료 조건 6: 신규 스크립트 줄 수

- `customer-home/scripts/check-locale-script.mjs`: **157줄** (200줄 이하 엄격 준수)
- `customer-home/scripts/check-locale-script.test.mjs`: **129줄** (200줄 이하 엄격 준수)

---

## 9. 하지 못한 것 (None)

- 누락되거나 미해결된 항목 없이 계획서의 모든 항목을 100% 이행했습니다.
- PLAN.md 금지 조항 준수:
  - 지정된 6건 외의 번역 미수정
  - `ko`, `en`, `zh`, `th` 파일 수정 없음
  - 세컨드브레인 접근 안 함
  - git commit / push / deploy 안 함 (클로드 검수 대기)
