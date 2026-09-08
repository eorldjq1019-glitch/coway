# G3 Progress Tracking

- [x] 1 storage.ts: fail-loud in production on missing R2, dev fallback + warn
- [x] 2 rateLimit.ts: fail-closed with TRPCError in production on missing Redis, dev in-memory fallback + warn
- [x] 3 firestore.ts: fail-loud in production on cert/parsing failure, removed coway-8b64e hardcoding
- [x] 4 catalogErrors.ts & catalog.ts: removed fallback products, throw CatalogUnavailableError, TRPC SERVICE_UNAVAILABLE
- [x] 5 client catalog: removed quiet fallbacks in useHomeProducts, added status/refetch, CatalogUnavailable banner in Home.tsx, 8 locales
- [x] 6 syncFailures.ts & consultations.ts: recordSyncFailure on 4 caught exceptions with stage name
- [x] 7 supabase.ts: added isSupabaseConfigured(), fail-loud recordSyncFailure if unconfigured in production
- [x] 8 idempotency: required idempotencyKey, atomic create() with ALREADY_EXISTS recovery in crm.ts and consultations.ts
- [x] 9 tests: failloud.test.ts (4 tests pass) and consultations.idempotency.test.ts (3 tests pass)
