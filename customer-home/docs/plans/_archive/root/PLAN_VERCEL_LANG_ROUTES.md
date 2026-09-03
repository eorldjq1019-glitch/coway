---
intent: 루트 vercel.json에 언어 서브패스 rewrite를 넣어 프로덕션에서 언어별 셸이 서빙되게 한다
risk: medium
owns:
  - vercel.json
verify: node -e "const c=require('./vercel.json');const s=c.rewrites.map(r=>r.source);console.log(JSON.stringify(s,null,1))"
attempt: 1
prior_failure:
  - 앞 PLAN의 owns에 vercel.json이라고만 적어 루트와 customer-home 중 어느 것인지 명확하지 않았다. agy가 customer-home/vercel.json을 고쳤으나 Vercel이 읽는 것은 루트 vercel.json이라 프로덕션에서 /ms/ 가 한국어 셸을 반환했다.
open:
  - none
---

# 루트 vercel.json 언어 rewrite 추가 (프로덕션 반영 안 됨)

## 문제 — 지금 프로덕션이 깨져 있다

```
https://eorldjq1019-glitch-coway-4dsk.vercel.app/ms/  → HTTP 200, <html lang="ko">
```

언어별 셸이 아니라 **한국어 루트 셸이 나온다.** `/ms/index.html` 을 직접 요청해도 같다.

원인: **Vercel 이 읽는 것은 레포 루트의 `vercel.json`** 인데, 언어 rewrite 는
`customer-home/vercel.json` 에만 들어갔다. 루트 파일은 아래처럼 catch-all 만 있어
`/ms/` 를 가로챈다.

```json
{ "source": "/(.*)", "destination": "/index.html" }
```

빌드 산출물은 정상이다 — 로컬 `dist/` 에 `en ms th id vi zh ja` 디렉터리가 전부 생성된다.
**라우팅 설정만 고치면 된다.**

## 고칠 것 — 루트 `vercel.json` 하나

`customer-home/vercel.json` 에 이미 검증된 형태가 있다. **그것과 동일한 rewrite 순서를
루트 `vercel.json` 에 적용**한다.

```json
"rewrites": [
  { "source": "/api/(.*)", "destination": "/api/index.ts" },
  { "source": "/(en|ms|th|id|vi|zh|ja)", "destination": "/$1/index.html" },
  { "source": "/(en|ms|th|id|vi|zh|ja)/(.*)", "destination": "/$1/index.html" },
  { "source": "/(.*)", "destination": "/index.html" }
]
```

**순서가 전부다.** `/api/` 가 맨 앞, 언어 패턴이 그다음, catch-all 이 맨 마지막이다.
catch-all 을 위로 올리면 지금 상태로 되돌아간다.

`buildCommand` 와 `outputDirectory` 는 **건드리지 마라.** 현재 값이 맞다.

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `customer-home/vercel.json` 수정. 이미 맞게 돼 있고 Vercel 이 안 읽는다.
  → **단, 참고용으로 읽는 것은 해도 된다.** 복사할 원본이다.
- **하지 마라**: `buildCommand`, `outputDirectory` 변경.
- **하지 마라**: 언어 목록 하드코딩을 다른 곳에 추가. 여기 한 곳이면 된다.
- **하지 마라**: `git push`. 커밋까지만 한다. 푸시는 사람이 한다.
- **하지 마라**: `npm run build` 실행. 설정 파일만 고치면 된다.

## 완료 조건

1. `node -e "const c=require('./vercel.json');console.log(JSON.stringify(c.rewrites,null,1))"`
   출력을 붙일 것. **순서가 api → 언어 → catch-all** 인지 확인.

2. **JSON 문법 확인**: 위 명령이 에러 없이 실행되면 통과.

3. `git show --stat HEAD` → 변경 파일이 **루트 `vercel.json` 하나**여야 한다.

4. `git status -sb` → `ahead 1`, **푸시하지 않았음** 확인.
