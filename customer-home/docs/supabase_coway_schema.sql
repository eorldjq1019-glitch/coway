-- Supabase Coway Schema Definition
-- Run location: Supabase Dashboard -> SQL Editor (run whole file)
-- Verification query after run:
--   select count(*) from public.failover_leads;
--   select count(*) from public.consultation_leads;
--   select count(*) from public.analytics_events;

-- 1. Failover Leads (Disaster recovery when Firestore is unavailable)
CREATE TABLE IF NOT EXISTS public.failover_leads (
  id TEXT PRIMARY KEY,
  payload_enc TEXT NOT NULL,
  phone_hash TEXT,
  source TEXT,
  ip_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'replayed', 'failed')),
  consultation_id TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  replayed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_failover_leads_status ON public.failover_leads (status);
CREATE INDEX IF NOT EXISTS idx_failover_leads_created_at ON public.failover_leads (created_at DESC);

ALTER TABLE public.failover_leads ENABLE ROW LEVEL SECURITY;

-- 2. Consultation Leads (Anonymized analytics/CRM mirror of consultations)
CREATE TABLE IF NOT EXISTS public.consultation_leads (
  id TEXT PRIMARY KEY,
  name TEXT,
  phone TEXT,
  email TEXT,
  preferred_at TIMESTAMPTZ,
  monthly_total INTEGER,
  term TEXT,
  product_count INTEGER,
  channel TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultation_leads_created_at ON public.consultation_leads (created_at DESC);

ALTER TABLE public.consultation_leads ENABLE ROW LEVEL SECURITY;

-- 3. Analytics Events (Coway Universal Visitor Tracking)
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id BIGSERIAL PRIMARY KEY,
  app VARCHAR(32) NOT NULL,            -- 'customer' | 'partners'
  sid VARCHAR(128) NOT NULL,           -- Anonymous session ID
  ts BIGINT NOT NULL,                  -- Unix millisecond timestamp
  type VARCHAR(64) NOT NULL,           -- 'page_view', 'step', 'scene_view', 'cta_click', etc.
  name VARCHAR(128) NOT NULL,          -- Event name (e.g., 'consult_submit', 'showroom_enter')
  props JSONB DEFAULT '{}'::jsonb,     -- Custom non-PII properties
  ua_class VARCHAR(32) DEFAULT 'unknown', -- 'mobile', 'desktop', 'bot'
  ip_hash VARCHAR(64) NOT NULL,        -- SHA-256 hashed IP for anonymous fraud/unique count
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance Indexes for Real-time Aggregation
CREATE INDEX IF NOT EXISTS idx_analytics_app_ts ON public.analytics_events (app, ts DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_sid ON public.analytics_events (sid);
CREATE INDEX IF NOT EXISTS idx_analytics_name ON public.analytics_events (app, name);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- 4. Public Snapshots (SUP2 추가 — 이 블록만 다시 실행해도 된다)
-- Disaster recovery cache for public catalogue, reviews, categories, banners, system config
CREATE TABLE IF NOT EXISTS public.public_snapshots (
  key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  payload_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.public_snapshots ENABLE ROW LEVEL SECURITY;

-- 5. SUP4B 추가 (failover_leads 재처리 견고화 열 및 status 제약 갱신)
ALTER TABLE public.failover_leads
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lease_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_error_code TEXT,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- status CHECK 제약 갱신 ('pending', 'processing', 'replayed', 'failed')
DO $$
BEGIN
  ALTER TABLE public.failover_leads DROP CONSTRAINT IF EXISTS failover_leads_status_check;
  ALTER TABLE public.failover_leads ADD CONSTRAINT failover_leads_status_check CHECK (status IN ('pending', 'processing', 'replayed', 'failed'));
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

