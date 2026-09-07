"""클로드 전용: C7/P3/E1 ARTIFACTS 항목 등록. 사용: python register_artifacts_20260908.py <repo> <batchId>
v2: check-artifacts의 absent는 '존재하면 안 되는 파일 경로' 목록이다. 문자열 부재는 negative-lookahead grep으로 쓴다."""
import json, io, sys
p = sys.argv[1] + '/_prod_batches/ARTIFACTS.json'; bid = sys.argv[2]
d = json.load(open(p, encoding='utf-8-sig'))
CH = "customer-home/client/src/"
def NOT(pat): return "^(?![^]*" + pat + ")[^]*$"
E = {
 "C7": {"files": ["_prod_batches/C7/REPORT.md", "_prod_batches/C7/check_realscene_all.py", "_prod_batches/C7/contact_375.png"],
        "grep": [[CH + "components/home/1an/roomAnchors.ts", "\"apt84-air\""],
                 [CH + "components/home/1an/roomAnchors.ts", "\"studio-style\""],
                 [CH + "components/home/1an/roomAnchors.ts", "\"apt84-purifier-stand\": \\{ bottomY: 82, centerX: 28, widthPct: 20 \\}"],
                 [CH + "components/home/1an/roomAnchors.ts", "\"apt84-induction\": \\{ bottomY: 65, centerX: 50, widthPct: 42 \\}"],
                 [CH + "components/home/1an/MobileProductModelSheet.tsx", "shrink-0 gap-2 py-3 overflow-x-auto"],
                 [CH + "hooks/useProductZoom.ts", "pointerType"],
                 [CH + "components/home/1an/ShowroomRealsceneView.tsx", NOT("getUniformScale")],
                 [CH + "components/home/1an/roomAnchors.ts", NOT("widthPct: null")]],
        "wired": [], "absent": ["_prod_batches/C7/patch-artifacts.mjs"], "maxLines": [], "minCount": [["_prod_batches/C7/shots", 48]]},
 "P3": {"files": ["_prod_batches/P3/REPORT.md", "partners-recruiting/client/src/components/SiteHeader.test.tsx"],
        "grep": [["partners-recruiting/client/src/components/SiteHeader.tsx", "scrollTo"],
                 ["partners-recruiting/client/src/components/SiteHeader.tsx", "useLocation"]],
        "wired": [], "absent": ["_prod_batches/P3/patch-artifacts.mjs"], "maxLines": [], "minCount": []},
 "E1": {"files": ["_prod_batches/E1/REPORT.md", "docs/ENV_VARIABLES.md", "customer-home/scripts/check-env-doc.mjs", "customer-home/scripts/check-env-doc.test.mjs"],
        "grep": [["customer-home/scripts/harness.mjs", "check-env-doc"], ["docs/ENV_VARIABLES.md", "레거시"], ["docs/ENV_VARIABLES.md", "필수"],
                 ["docs/ENV_VARIABLES.md", NOT("AIza")], ["docs/ENV_VARIABLES.md", NOT("BEGIN PRIVATE KEY")]],
        "wired": [], "absent": ["_prod_batches/E1/patch-artifacts.mjs"], "maxLines": [], "minCount": []},
}
d[bid] = E[bid]
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n"); print(bid, len(d))
