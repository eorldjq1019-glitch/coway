-- Supabase Analytics Events Table DDL
-- Coway Universal Visitor Tracking (customer-home & partners-recruiting)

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
