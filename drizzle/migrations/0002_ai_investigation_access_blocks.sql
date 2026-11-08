CREATE TABLE public.ai_investigation_access_blocks (model_id text PRIMARY KEY, status integer NOT NULL, message text NOT NULL, blocked_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.ai_investigation_access_blocks TO service_role;
ALTER TABLE public.ai_investigation_access_blocks ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.ai_investigation_access_blocks IS 'Server-only durable provider denial state; clear only after provider access is restored. No client policies.';