"""클로드 전용: HOTFIX22 산출물 명세 등록."""
import json, io
p = '_prod_batches/ARTIFACTS.json'
d = json.load(open(p, encoding='utf-8-sig'))
NOT = lambda x: "^(?![^]*" + x + ")[^]*$"
d['HOTFIX22'] = {
 "files": ["_prod_batches/HOTFIX22/REPORT.md", "customer-home/shared/stripUndefined.ts",
           "customer-home/shared/stripUndefined.test.ts", "customer-home/scripts/check-firestore-undefined.mjs"],
 "grep": [["customer-home/shared/consultationCore.ts", "stripUndefined"],
          ["customer-home/scripts/harness.mjs", "check-firestore-undefined"],
          ["customer-home/server/routers/consultations.ts", NOT("specialCode: undefined")],
          ["customer-home/server/routers/consultations.ts", "channel: \"general\""],
          ["customer-home/shared/stripUndefined.ts", "export function stripUndefined"],
          ["customer-home/server/routers/consultations.test.ts", "specialCode"],
          ["customer-home/shared/consultationCore.ts", NOT("ignoreUndefinedProperties")]],
 "wired": [], "absent": ["_prod_batches/HOTFIX22/patch-artifacts.mjs"], "maxLines": [], "minCount": []}
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print('HOTFIX22 registered, keys:', len(d))
