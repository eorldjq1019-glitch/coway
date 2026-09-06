# HOTFIX16-D — Header Brand Redesign Verification Report

- Status: PASS
- Browser: Chromium (channel="chrome")
- Timestamp: 2026-09-07 08:27:08
- Total Screenshots: 3 / 3

## 1. Summary by Viewport

| Viewport | Nav Height (56~60) | Overflow Check | Logo naturalWidth (>0) | Tab Contrast (>=4.5) | CTA Height (>=36) |
|---|---|---|---|---|---|
| Mobile (375x812) | 56.0px (PASS) | scroll=357/client=357 (PASS) | 32px (PASS) | 4.69:1 (PASS) | 36.0px (PASS) |
| Tablet (768x1024) | 60.0px (PASS) | scroll=742/client=742 (PASS) | 32px (PASS) | 4.69:1 (PASS) | 36.0px (PASS) |
| Desktop (1280x800) | 60.0px (PASS) | scroll=1142/client=1142 (PASS) | 32px (PASS) | 4.69:1 (PASS) | 36.0px (PASS) |

## 2. Screenshots
- `m375.png`
- `t768.png`
- `d1280.png`

## 3. Errors
None

## 4. Raw check_header.py Output
```text
[*] Starting vite preview on port 4181...
[*] Server is up and ready.

[*] Checking Mobile (375x812)...
  - Nav Height: 56.0px (PASS)
  - Overflow: scroll=357, client=357 (PASS)
  - Logo naturalWidth: 32 (PASS)
  - Tab Contrast: 4.69:1 (PASS)
  - CTA Height: 36.0px (PASS)
  - Shot: m375.png

[*] Checking Tablet (768x1024)...
  - Nav Height: 60.0px (PASS)
  - Overflow: scroll=742, client=742 (PASS)
  - Logo naturalWidth: 32 (PASS)
  - Tab Contrast: 4.69:1 (PASS)
  - CTA Height: 36.0px (PASS)
  - Shot: t768.png

[*] Checking Desktop (1280x800)...
  - Nav Height: 60.0px (PASS)
  - Overflow: scroll=1142, client=1142 (PASS)
  - Logo naturalWidth: 32 (PASS)
  - Tab Contrast: 4.69:1 (PASS)
  - CTA Height: 36.0px (PASS)
  - Shot: d1280.png

==================================================
Verification Result: PASS
Report written to: C:\Users\cs376\안티그래비티\코웨이\_prod_batches\HOTFIX16-D\REPORT.md
Screenshots: m375.png, t768.png, d1280.png
All header design criteria & gates verified successfully!
```
