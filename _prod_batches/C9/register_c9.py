"""클로드 전용: C9 산출물 명세 등록."""
import json, io
p = '_prod_batches/ARTIFACTS.json'
d = json.load(open(p, encoding='utf-8-sig'))
CA = "customer-home/client/src/"
NOT = lambda x: "^(?![^]*" + x + ")[^]*$"
d['C9'] = {
 "files": ["_prod_batches/C9/REPORT.md", "_prod_batches/C9/check_customer_fixes.py",
           "_prod_batches/C9/contact_c9.png", "_prod_batches/C9/gate_results.json",
           CA + "lib/cardDiscount.ts", "customer-home/scripts/check-hardcoded-money.mjs"],
 "grep": [[CA + "components/home/1an/roomAnchors.ts", "export const MAX_CONTENT_WIDTH_PCT = 50"],
          [CA + "lib/cardDiscount.ts", "export function getCardDiscount"],
          ["customer-home/scripts/harness.mjs", "check-hardcoded-money"],
          [CA + "lib/pdfEstimateUtils.ts", NOT("15000")],
          [CA + "components/home/1an/BudgetSlider.tsx", NOT("13000")],
          [CA + "lib/pdfEstimateUtils.ts", NOT("직영점")],
          [CA + "lib/quoteImage.ts", NOT("사업단")],
          ["customer-home/server/db/crmDispatcher.ts", NOT("coway\\.shop")],
          ["customer-home/server/routers/partnerPortal.ts", NOT("coway\\.live")],
          [CA + "pages/PartnerPortal.tsx", "isLoading"]],
 "wired": [], "absent": ["_prod_batches/C9/patch-artifacts.mjs"], "maxLines": [],
 "minCount": [["_prod_batches/C9/shots", 23]]}
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print('C9 registered, keys:', len(d))
