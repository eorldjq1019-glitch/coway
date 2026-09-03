# G9 Progress Tracking

- [x] 1 Backup automation: .github/workflows/firestore-backup.yml (daily KST 03:00) & package.json @google-cloud/firestore
- [x] 2 Scheduled tick via Vercel Cron: vercel.json crons & server/_core/scheduledTick.ts & app.ts GET /api/scheduled/tick & CRON_SECRET guard
- [x] 3 Lockfile unification: remove pnpm-lock.yaml & patches & remove pnpm.patchedDependencies, single npm package-lock.json
- [x] 4 CI gate: update customer-home-ci.yml to npm ci and strict npm audit --omit=dev --audit-level=high (continue-on-error removed)
- [x] 5 Remove unused dependencies & files: xlsx, recharts, embla-carousel-react, input-otp, streamdown removed (296 packages pruned)
- [x] 6 verify: npm audit --omit=dev --audit-level=high & npm run harness (14/14 PASS, 0 errors)
