# 하네스 재작성 + 위젯 로직 테스트, 범위 한정 커밋 (push 금지)

## 배경
저장소에는 이전 세션의 미검토 대규모 미커밋 변경(카탈로그, 서버 코어, 이미지 에셋 등)이
섞여 있다. 이번엔 오늘 검증 완료한 두 작업(하네스 점수제 폐지, 위젯 계산 로직 테스트 추가)만
정확히 골라서 커밋한다. **절대 `git push`하지 말 것 — 사용자가 개발 완료 후 직접 push 예정.**
**절대 `git add -A`/`git add .` 쓰지 말 것.**

## 커밋할 파일 (정확히 이 목록만 `git add`)

```
customer-home/scripts/harness.mjs
customer-home/scripts/harness/01-static-guard.mjs
customer-home/scripts/harness/02-business-guard.mjs
customer-home/scripts/harness/02-business-guard.ts
customer-home/scripts/harness/03-lifecycle-simulation.mjs
customer-home/scripts/harness/03-lifecycle-simulation.ts
customer-home/server/db/partnerSettlementExport.ts
customer-home/client/src/lib/adminHappyCallQueueCalc.ts
customer-home/client/src/lib/adminHappyCallQueueCalc.test.ts
customer-home/client/src/lib/careModeSelectionCalc.ts
customer-home/client/src/lib/careModeSelectionCalc.test.ts
customer-home/client/src/lib/competitorBattleCardCalc.ts
customer-home/client/src/lib/competitorBattleCardCalc.test.ts
customer-home/client/src/lib/ctiSalesCopilotCalc.ts
customer-home/client/src/lib/ctiSalesCopilotCalc.test.ts
customer-home/client/src/lib/estimateReceiptCalc.ts
customer-home/client/src/lib/estimateReceiptCalc.test.ts
customer-home/client/src/lib/maskingReasonCalc.ts
customer-home/client/src/lib/maskingReasonCalc.test.ts
customer-home/client/src/lib/partnerOnboardingQuestCalc.ts
customer-home/client/src/lib/partnerOnboardingQuestCalc.test.ts
customer-home/client/src/lib/penaltySimulationCalc.ts
customer-home/client/src/lib/penaltySimulationCalc.test.ts
customer-home/PLAN_HARNESS_REALGATES.md
customer-home/PLAN_WIDGET_LOGIC_TESTS.md
```

`customer-home/package.json`은 오늘 작업과 무관한 이전 변경(`dev` 스크립트의 `NODE_ENV` 제거)이 섞여
있으므로 **포함하지 말 것**. 그 외 카탈로그/서버코어/이미지 에셋/9개 위젯 tsx 파일 등은 아직 미검토
상태이므로 **절대 add하지 말 것**.

## 작업
1. 위 목록 파일들만 정확히 `git add`.
2. 커밋 메시지:
   ```
   fix(harness): replace arbitrary point scoring with real pass/fail gates that call actual source code; add unit tests for widget calc logic
   ```
3. `git push`는 절대 하지 말 것 (사용자가 개발 완료 후 직접 push).
4. 새로운 코드 수정 금지 — 순수 스테이징+커밋만.

## 검증
- 커밋 후 `git status`로 위 목록 외 파일들이 여전히 미스테이징 상태인지 확인 (staged 목록이 정확히 위 25개 파일과 일치해야 함).
- `git log -1 --stat`으로 커밋 내용 확인.
- **push는 수행하지 않았음을 최종 보고에 명시.**
