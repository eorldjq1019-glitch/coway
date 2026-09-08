#!/usr/bin/env bash
# 체인 실행기. 인자 하나가 체인 하나("G2a3-tier-remap G2a4-auth-tests"), 여러 인자면 병렬.
# 각 단계: 스냅샷 → agy(20분 타임아웃, PROGRESS.md 체크포인트) → check-handoff → verify PASS면 owns 경로만 커밋 → 다음.
# owns 위반은 기록만 하고(병렬 체인 간 노이즈가 섞임) 클로드가 사후 검토한다. verify FAIL이면 그 체인만 중단.
# 커밋은 `git commit -- <owns 경로>`로 경로 한정(다른 체인이 스테이징한 파일이 섞이지 않게).
# 사용: bash run-chains.sh "A B" "C D"   (백그라운드로 띄우려면 powershell Start-Process bash -ArgumentList ...)
cd "$(dirname "$0")" || exit 1
ROOT="C:/Users/cs376/안티그래비티/코웨이/customer-home"
REPO="C:/Users/cs376/안티그래비티/코웨이"
CHK="C:/Users/cs376/안티그래비티/_tools/check-handoff.mjs"
MODEL="${AGY_MODEL:-gemini-3.8-flash-medium}"
PRINT_TIMEOUT="${AGY_PRINT_TIMEOUT:-20m}"

PROMPT='Read PLAN.md in this directory and implement it completely, following it step by step. The project is ../../customer-home.
Checkpointing: keep a file PROGRESS.md in this directory. If it already exists, read it first and skip the items marked [x]. After you finish each numbered item of the plan, append a line "- [x] <item number> <short note>" to PROGRESS.md immediately, and keep the code compiling after every item.
Work fast: do not run the full harness unless the verify command includes it, and run it only once at the end.
커밋·push·세컨드브레인 쓰기 금지. 작업 완료 후 verify 명령만 실행하고 결과 보고.'

owns_paths() {
  node -e '
    const fs=require("fs");
    const m=fs.readFileSync("PLAN.md","utf8").replace(/^\uFEFF/,"").match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if(!m){process.exit(0)}
    const lines=m[1].split(/\r?\n/);let inOwns=false;const out=[];
    for(const l of lines){ if(/^owns:/.test(l)){inOwns=true;continue} if(inOwns&&/^\s+-\s+/.test(l)){out.push(l.replace(/^\s+-\s+/,"").trim())} else if(inOwns&&/^\S/.test(l)){inOwns=false} }
    console.log(out.join("\n"));
  '
}

commit_owns() {
  local d=$1
  local -a paths=()
  while IFS= read -r p; do [ -n "$p" ] && paths+=("$p"); done < <(owns_paths)
  [ ${#paths[@]} -eq 0 ] && return 0
  ( cd "$REPO" || exit 1
    for p in "${paths[@]}"; do git add -A -- "$p" 2>/dev/null; done
    if git diff --cached --quiet -- "${paths[@]}" 2>/dev/null; then
      echo "[$d] 커밋할 변경 없음"
    else
      git commit -q -m "$d: 체크포인트 커밋 (verify PASS)" -m "PLAN: _prod_batches/$d/PLAN.md" -- "${paths[@]}" 2>/dev/null \
        && echo "[$d] 커밋 $(git rev-parse --short HEAD)" || echo "[$d] 커밋 실패(경로 한정) — 수동 확인"
    fi )
}

step() {
  local d=$1
  (
    cd "$d" || exit 1
    node "$CHK" --snapshot --roots "$ROOT" 2>&1 | tail -1 | sed "s/^/[$d] /"
    echo "[$d] 시작 $(date +%T)"
    agy --new-project --model "$MODEL" --print-timeout "$PRINT_TIMEOUT" -p "$PROMPT" --dangerously-skip-permissions > "../$d.agy.log" 2>&1
    echo "[$d] exit=$? $(date +%T)"
    out=$(node "$CHK" 2>&1 | grep -E "^A\.|^B\.|^결과|^   - ")
    echo "$out" | sed "s/^/[$d] /"
    if echo "$out" | grep -q "^B\. 검증 명령(verify) PASS"; then
      commit_owns "$d"
      exit 0
    fi
    exit 1
  )
}

chain() {
  for d in $1; do
    step "$d" || { echo "[$d] verify FAIL → 체인 중단 $(date +%T)"; return 1; }
  done
  echo "체인 완료: $1 $(date +%T)"
}

for c in "$@"; do ( chain "$c" ) & done
wait
echo "체인 종료 $(date +%T)"
