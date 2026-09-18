# REPO_HYGIENE — 에이전트 산출물 .gitignore 적용 결과 보고서

## 1. 개요
- **작업 목적**: 저장소 내 누적된 에이전트 산출물 381개(`agy_*`, `codex_*`, `harness_*`, `snap_*`, `PLAN.md`, `.handoff-snapshot`, `shots`, `scripts/out`, `_prod_batches` 산출물)로 인한 초기 스캔 지연 방지 및 저장소 정리.
- **적용 규칙**: 루트 `.gitignore`에 PLAN.md 명시 18개 규칙 추가. 하위 `.gitignore`는 중복 없이 루트 규칙으로 처리. 파일 이동/삭제 없음.

---

## 2. 미추적 파일 개수 전/후 비교
- **적용 전 미추적 파일 수**: 382개 (PLAN.md 기준 381개)
- **적용 후 미추적 파일 수**: 107개
- **무시(Ignore) 처리된 산출물 수**: 275개 파일 ignore 처리 완료

---

## 3. REPORT 추적 보존 확인 (`git check-ignore`)
- **명령어**: `git check-ignore -v customer-home/REPORT_ADMIN_FIX_4_9.md`
- **결과**: exit code 1 (출력 없음 — 무시되지 않음)
- **판정**: **PASS** (REPORT 파일은 추적 대상으로 정상 보존됨)

---

## 4. 하위 .gitignore 점검 결과 (customer-home / partners-recruiting)
- `customer-home/.gitignore`: 충돌 규칙 없음. 중복 추가 생략.
- `partners-recruiting/.gitignore`: 충돌 규칙 없음. 중복 추가 생략.

---

## 5. 잔여 미추적 파일 목록 전문 (`git status --short | grep '^??'`)
```
?? .agents/skills/
?? .codex/
?? REPORT_AVG_LABEL.md
?? REPORT_BRAND_SELFTEST.md
?? REPORT_BRAND_SHELL.md
?? REPORT_COWAY_FIX_A2.md
?? REPORT_FONT_GOWUN.md
?? REPORT_FONT_GOWUN_B.md
?? REPORT_FONT_GOWUN_C.md
?? REPORT_HONEYPOT_WIRING.md
?? REPORT_HONEYPOT_WIRING2.md
?? REPORT_PII_CONSENT_VERSION.md
?? REPORT_RENAME_AGENCY.md
?? _prod_batches/BRAND_SELFTEST_WIRING.md
?? _prod_batches/BRAND_SHELL.md
?? _prod_batches/FONT_GOWUN.md
?? _prod_batches/FONT_GOWUN_B.md
?? _prod_batches/FONT_GOWUN_C.md
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA1.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA1_10.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA2.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA2_10.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA2_2.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA2_8.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixA2_9.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixB4.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixB5.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixC.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_fixC2.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_leftoverB3.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_leftoverB4.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_leftoverB5.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_leftoverBC.txt
?? _prod_batches/GO_LIVE_CHECK/review/prompt_leftoverBC2.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_a_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_b_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_c_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_d_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA1.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA1_10.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA1_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_10.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_10_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_2.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_2_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_8.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_8_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_9.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_9_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixA2_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixB4.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixB4_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixB5.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixB5_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixC.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixC2.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixC2_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_fixC_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverB3.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverB3_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverB4.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverB4_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverB5.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverB5_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverBC.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverBC2.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverBC2_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/review_leftoverBC_stderr.txt
?? _prod_batches/GO_LIVE_CHECK/review/stderr_fixA1_10.txt
?? _prod_batches/PROMO_LANDING/
?? _prod_batches/agy_push_stderr2.txt
?? _prod_batches/agy_push_stdout2.txt
?? _prod_batches/coway_plans/CL-M1_PLAN.md
?? _prod_batches/coway_plans/CL-M1b_PLAN.md
?? _prod_batches/coway_plans/CL-R1_PLAN.md
?? customer-home/PLAN_NEXT_ADMIN_7_8_FIX.md
?? customer-home/REPORT_ADMIN_MFA_DEV_BYPASS_2.md
?? customer-home/REPORT_AUDITLOG_COLD_ARCHIVE.md
?? customer-home/REPORT_COWAY_FIX_B.md
?? customer-home/REPORT_COWAY_FIX_B_3.md
?? customer-home/REPORT_COWAY_FIX_B_4.md
?? customer-home/REPORT_COWAY_FIX_C.md
?? customer-home/REPORT_COWAY_FIX_C_2.md
?? customer-home/REPORT_COWAY_SMALL_BUNDLE_2.md
?? customer-home/REPORT_FORM_ABUSE.md
?? customer-home/REPORT_RETENTION_5Y.md
?? customer-home/REPORT_SETTLE_TEST_HARDEN.md
?? customer-home/REPORT_SETTLE_TOKEN.md
?? customer-home/REPORT_TEST_REDIS_ISOLATION.md
?? customer-home/_prod_batches/COWAY_INBOX_LANDING_BADGE/
?? customer-home/_prod_batches/COWAY_PROMO_SLUG/
?? customer-home/_prod_batches/REPORT_PUSH.md
?? customer-home/_prod_batches/full_vitest_2030.txt
?? customer-home/_prod_batches/full_vitest_2145.txt
?? customer-home/_prod_batches/full_vitest_2145_files.txt
?? customer-home/_prod_batches/harness_2140.txt
?? customer-home/codex_probe_stdout.txt
?? customer-home/server/attendance.scope.test.ts
?? customer-home/server/auth.session.test.ts
?? customer-home/server/consultations.payload.test.ts
?? customer-home/server/pricing.validation.test.ts
?? partners-recruiting/REPORT_GATE_PARTNERS.md
?? partners-recruiting/REPORT_GATE_PARTNERS_CI.md
?? partners-recruiting/REPORT_PARTNERS_CONSENT_SHARED.md
?? partners-recruiting/REPORT_PII_FIX.md
?? skills-lock.json
```

---

## 6. 관측 및 범위 외 발견 사항
1. **`_prod_batches/GO_LIVE_CHECK/review/`**: 하위 52개 파일(`prompt_*.txt`, `review_*.txt`, `review_*_stderr.txt` 등)은 PLAN.md 1항의 패턴(`**/_prod_batches/**/prompt.txt`)과 일치하지 않아 미추적으로 남아있음.
2. **`customer-home/codex_probe_stdout.txt`**: PLAN.md 1항 패턴에 `codex_*_stdout.txt`는 포함되지 않아 미추적으로 남아있음.
3. **`_prod_batches/coway_plans/CL-M1_PLAN.md` 등**: `**/PLAN.md` 단일 파일명 매칭으로 인해 `*_PLAN.md` 형태는 미추적으로 남아있음.
4. **엄격한 계약 준수**: PLAN.md 명시 18개 규칙만 정확히 적용하였으며, 임의로 규칙 범위를 확장하지 않았음.
