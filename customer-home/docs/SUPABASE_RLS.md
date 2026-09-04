# Supabase RLS (Row Level Security) 정책 가이드

> **중요 안내**: 아래 SQL 스크립트는 코웨이 시스템의 데이터 무결성 및 개인정보 보호(PIPA)를 위해 **사장님이 직접 Supabase SQL Editor(콘솔)에서 실행**해야 합니다.
> 서버 애플리케이션 코드는 `service_role` 키로만 미러링 및 읽기/쓰기를 수행하며, 일반 공개(`anon`, `authenticated`) 접근은 RLS 정책으로 원천 차단됩니다.

---

## 1. 개요 및 배경
- 코웨이 고객 상담 리드(`leads`) 및 동기화 실패 내역(`sync_failures`)은 민감한 고객 개인정보(이름, 연락처, 희망일시 등)를 포함합니다.
- Supabase 미러링 데이터베이스에 불법적인 직접 REST/GraphQL 접근을 막기 위해 모든 테이블에 RLS를 활성화하고, 오직 `service_role` 계정만 CRUD 권한을 갖도록 강제합니다.

---

## 2. Supabase 콘솔 적용 SQL

Supabase 대시보드 (`https://supabase.com/dashboard/project/<PROJECT_REF>/sql`) 접속 후 새 쿼리 창에 아래 SQL을 붙여넣고 **Run**을 실행하십시오:

```sql
-- ====================================================================
-- 1. leads 테이블 RLS 활성화 및 정책 수립
-- ====================================================================
ALTER TABLE IF EXISTS public.leads ENABLE ROW LEVEL SECURITY;

-- 기존 정책 삭제 (클린 적용)
DROP POLICY IF EXISTS "Deny all public access to leads" ON public.leads;
DROP POLICY IF EXISTS "Service role full access to leads" ON public.leads;

-- service_role 전용 CRUD 허용 정책
CREATE POLICY "Service role full access to leads"
ON public.leads
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- anon / authenticated 공개 차단 정책 (명시적 거부)
CREATE POLICY "Deny all public access to leads"
ON public.leads
FOR ALL
TO anon, authenticated
USING (false);


-- ====================================================================
-- 2. sync_failures 테이블 RLS 활성화 및 정책 수립
-- ====================================================================
ALTER TABLE IF EXISTS public.sync_failures ENABLE ROW LEVEL SECURITY;

-- 기존 정책 삭제
DROP POLICY IF EXISTS "Deny all public access to sync_failures" ON public.sync_failures;
DROP POLICY IF EXISTS "Service role full access to sync_failures" ON public.sync_failures;

-- service_role 전용 CRUD 허용 정책
CREATE POLICY "Service role full access to sync_failures"
ON public.sync_failures
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- anon / authenticated 공개 차단 정책 (명시적 거부)
CREATE POLICY "Deny all public access to sync_failures"
ON public.sync_failures
FOR ALL
TO anon, authenticated
USING (false);


-- ====================================================================
-- 3. 테이블 권한 회수 (anon 기본 권한 무효화)
-- ====================================================================
REVOKE ALL ON public.leads FROM anon, authenticated;
REVOKE ALL ON public.sync_failures FROM anon, authenticated;
GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.sync_failures TO service_role;
```

---

## 3. 검증 방법
1. Supabase 대시보드의 **Authentication > Policies** 메뉴에서 `leads` 및 `sync_failures` 테이블에 RLS가 **Enabled** 상태이고, 정책이 적용되었는지 확인합니다.
2. 익명(anon) 키로 `curl` 요청 시 `401/403 Unauthorized` 혹은 빈 배열이 반환되는지 확인합니다:
   ```bash
   curl -H "apikey: <VITE_SUPABASE_ANON_KEY>" \
        -H "Authorization: Bearer <VITE_SUPABASE_ANON_KEY>" \
        https://<PROJECT_REF>.supabase.co/rest/v1/leads
   ```
   결과: `[]` (RLS로 인해 조회되지 않음)
