"""클로드 전용: P6 산출물 명세 등록."""
import json, io
p = '_prod_batches/ARTIFACTS.json'
d = json.load(open(p, encoding='utf-8-sig'))
PR = "partners-recruiting/client/src/"
NOT = lambda x: "^(?![^]*" + x + ")[^]*$"
d['P6'] = {
 "files": ["_prod_batches/P6/REPORT.md", "_prod_batches/P6/check_public_pages.py", "_prod_batches/P6/contact_p6.png"],
 "grep": [[PR + "quality.css", "\\.tool-onboarding"],
          [PR + "quality.css", "\\.customer-card"],
          [PR + "App.tsx", "/privacy"],
          [PR + "pages/Home.tsx", NOT("vercel\\.app")],
          ["partners-recruiting/shared/commissionDefaults.ts", NOT("180000")],
          [PR + "components/ManusDialog.tsx", NOT("w-\\[400px\\]")],
          [PR + "pages/PartnerTools.tsx", "<li"]],
 "wired": [], "absent": ["_prod_batches/P6/patch-artifacts.mjs"], "maxLines": [],
 "minCount": [["_prod_batches/P6/shots", 24]]}
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print('P6 registered, keys:', len(d))
