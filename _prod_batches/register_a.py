"""클로드 전용: A1/A2 산출물 명세 등록. 사용: python register_a.py <A1|A2>"""
import json, io, sys
p = '_prod_batches/ARTIFACTS.json'
d = json.load(open(p, encoding='utf-8-sig'))
NOT = lambda x: "^(?![^]*" + x + ")[^]*$"
CA = "customer-home/client/src/"
E = {
 "A2": {"files": ["_prod_batches/A2/REPORT.md", "customer-home/scripts/check-rbac-parity.mjs"],
        "grep": [["customer-home/scripts/harness.mjs", "check-rbac-parity"],
                 ["customer-home/server/db/admin.users.ts", "clearCache\\(\\)"],
                 [CA + "components/admin/AdminNavAccordion.tsx", "shared/roles"],
                 [CA + "components/admin/AdminNavAccordion.tsx", NOT("super_admin: 4")],
                 ["customer-home/server/routers/auditLogsRouter.ts", "president"],
                 ["customer-home/server/db/admin.users.ts", "doc\\(user\\.openId\\)"]],
        "wired": [], "absent": ["_prod_batches/A2/patch-artifacts.mjs"], "maxLines": [], "minCount": []},
 "A1": {"files": ["_prod_batches/A1/REPORT.md", "_prod_batches/A1/check_admin_ui.py",
                  "_prod_batches/A1/gate_results.json", "_prod_batches/A1/contact_admin.png"],
        "grep": [[CA + "pages/AdminShell.css", "admin-shell-dark"],
                 [CA + "pages/AdminShell.tsx", "\"dark\""],
                 [CA + "components/admin/PiiWatermark.tsx", "intensity"],
                 [CA + "components/admin/PiiWatermark.css", NOT("color: currentColor")],
                 [CA + "pages/AdminPartnerStyles.css", "--admin-text-main"]],
        "wired": [], "absent": ["_prod_batches/A1/patch-artifacts.mjs"], "maxLines": [],
        "minCount": [["_prod_batches/A1/shots", 20]]},
}
bid = sys.argv[1]
d[bid] = E[bid]
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print(bid, 'registered, keys:', len(d))
