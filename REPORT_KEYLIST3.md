# REPORT_KEYLIST3

## 수정 내역 (owns 대조)

1. `customer-home/client/src/lib/developerSections.ts:49`
   - 전: `    description: "런타임 기능 플래그 제어, 비디오 패널 및 AI 콜센터 데모 링크",`
   - 후: `    description: "런타임 기능 플래그 제어 및 AI 콜센터 데모 링크",`
2. `customer-home/client/src/pages/AdminDeveloperConsole.tsx:124`
   - 전: `          <p>스위치를 바꾸면 서버는 30초 안에 반영됩니다. 열려 있는 화면은 새로고침하거나 탭으로 돌아올 때 바뀝니다(그대로 두면 최대 5분).</p>`
   - 후: `          <p>스위치를 바꾸면 서버는 30초 안에 반영됩니다. 열려 있는 화면은 새로고침하거나 탭으로 돌아올 때 바뀝니다(늦어도 1분 반).</p>`

## verify 결과 (exit code 0)

```
   Duration  1.99s (transform 548ms, setup 113ms, import 1.94s, tests 285ms, environment 0ms)
```
(`Test Files  4 passed (4)`, `Tests  24 passed (24)`)
