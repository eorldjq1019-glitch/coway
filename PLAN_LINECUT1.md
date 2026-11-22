---
intent: LINECUT1 — LATEREAD1 이 server/db/publicReadCache.ts 에 8줄을 넣어 201줄이 되어 200줄 래칫 게이트가 실패한다. 넣은 catch 블록 3줄을 한 줄로 합쳐 199줄로 줄인다(동작 변화 없음)
risk: low
bundle: "배포 직전 하네스 200줄 래칫 하나를 푸는 한 파일 줄 합치기라 단독 처리"
owns:
  - "customer-home/server/db/publicReadCache.ts"
tests_checked: "클로드가 11-23 레인 HEAD 484df1c 고정형 노트북 하네스에서 확인: 63개 게이트 중 200줄 래칫 하나만 실패(server/db/publicReadCache.ts 신규 200줄 초과 201줄). wc -l 201. 합칠 자리 148-150줄은 LATEREAD1 이 넣은 catch 블록이고 문구 '재확인 실패는 적재로 진행' 은 파일에 한 번만 있다. 시험은 catch 안을 보지 않는다(server/sup5b3.test.ts 는 동작만 단언)."
verify: cd customer-home && npx vitest run server/sup5b3.test.ts server/publicReadCache.test.ts
attempt: 1
prior_failure:
  - none
open:
  - none
---

# LINECUT1 — publicReadCache.ts catch 블록 한 줄로

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 이 파일 말고는 고치지 마라.

## 할 일

`server/db/publicReadCache.ts` 148-150줄 세 줄

```ts
                } catch {
                  // 재확인 실패는 적재로 진행
                }
```

을 아래 한 줄로 바꾼다(들여쓰기 16칸 그대로).

```ts
                } catch { /* 재확인 실패는 적재로 진행 */ }
```

147줄(`if (ready !== null ...`)과 151줄(`              }`)은 그대로 둔다. 바꾼 뒤 `wc -l` 이 199 여야 한다.

## 허용

- 위 세 줄을 한 줄로 바꾸는 것만.
- 끝나면 커밋한다:

git commit -m "chore(cache): LINECUT1 publicReadCache.ts catch 블록 한 줄로 — 200줄 래칫"

## 금지

- 재확인 로직(publicReadCache.ts:143-151)의 동작·조건을 바꾸지 마라. 다른 줄을 지우거나 합치지 마라.
- 시험 파일을 고치지 마라.
