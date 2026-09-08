"""클로드 전용: C7 2차 산출물 명세 등록."""
import json, io
p = '_prod_batches/ARTIFACTS.json'
d = json.load(open(p, encoding='utf-8-sig'))
CH = "customer-home/client/src/"
NOT = lambda pat: "^(?![^]*" + pat + ")[^]*$"
d['C7'] = {
 "files": ["_prod_batches/C7/REPORT.md", "_prod_batches/C7/check_realscene_all.py",
           "_prod_batches/C7/contact_375.png", "_prod_batches/C7/gate_results.json"],
 "grep": [[CH + "components/home/1an/roomAnchors.ts", "\"apt84-air\""],
          [CH + "components/home/1an/roomAnchors.ts", "\"studio-style\""],
          [CH + "components/home/1an/roomAnchors.ts", "\"apt84-purifier-stand\": \\{ bottomY: 82, centerX: 28, widthPct: 20 \\}"],
          [CH + "components/home/1an/roomAnchors.ts", "\"apt84-induction\": \\{ bottomY: 65, centerX: 50, widthPct: 42 \\}"],
          [CH + "components/home/1an/MobileProductModelSheet.tsx", "shrink-0 gap-2 py-3 overflow-x-auto"],
          [CH + "hooks/useProductZoom.ts", "pointerType"],
          [CH + "hooks/useProductZoom.ts", "committedScale"],
          [CH + "components/home/1an/ShowroomRealsceneView.tsx", "committedScale"],
          [CH + "components/home/1an/ShowroomRealsceneView.tsx", NOT("getUniformScale")],
          [CH + "components/home/1an/ShowroomRealsceneView.tsx", NOT("__setAppliance")],
          [CH + "components/home/1an/ShowroomRealsceneView.tsx", NOT("100dvh - 56px")],
          [CH + "components/home/1an/roomAnchors.ts", NOT("widthPct: null")],
          [CH + "components/home/1an/roomAnchors.ts", NOT("transform = `scale")]],
 "wired": [], "absent": ["_prod_batches/C7/patch-artifacts.mjs"], "maxLines": [],
 "minCount": [["_prod_batches/C7/shots", 23]]}
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print('C7 registered, keys:', len(d))
