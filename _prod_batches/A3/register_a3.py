import json
import io

p = '_prod_batches/ARTIFACTS.json'
with open(p, 'r', encoding='utf-8-sig') as f:
    d = json.load(f)

d['A3'] = {
    "files": [
        "_prod_batches/A3/REPORT.md",
        "_prod_batches/A3/check_admin_ui.py",
        "_prod_batches/A3/gate_results.json",
        "_prod_batches/A3/contact_admin.png"
    ],
    "grep": [
        ["customer-home/client/src/pages/AdminShell.css", "admin-shell-dark"],
        ["customer-home/client/src/pages/AdminShell.tsx", "\"dark\""],
        ["customer-home/client/src/components/admin/PiiWatermark.tsx", "intensity"],
        ["customer-home/client/src/components/admin/PiiWatermark.css", "^(?![^]*color: currentColor)[^]*$"],
        ["customer-home/client/src/components/admin/AdminBranchSelector.tsx", "^(?![^]*강남 본점)[^]*$"],
        ["customer-home/client/src/components/admin/AdminNavAccordion.tsx", "autoComplete=\"off\""],
        ["customer-home/client/src/pages/AdminMarketingConsents.tsx", "^(?![^]*야간)[^]*$"],
        ["customer-home/client/src/pages/AdminPartnerStyles.css", "--admin-text-main"]
    ],
    "wired": [],
    "absent": ["_prod_batches/A3/patch-artifacts.mjs"],
    "maxLines": [],
    "minCount": [["_prod_batches/A3/shots", 24]]
}

with io.open(p, 'w', encoding='utf-8') as f:
    f.write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")

print("A3 registered successfully")
