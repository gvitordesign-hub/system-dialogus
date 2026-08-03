-- ============================================================
-- 037_openrouter_provider.sql — Add OpenRouter support
--
-- Modifies the check constraints on `ai_configs` and `ai_usage_log`
-- to allow 'openrouter' as a valid AI provider.
-- ============================================================

-- 1. Modify constraint on ai_configs
ALTER TABLE public.ai_configs
  DROP CONSTRAINT IF EXISTS ai_configs_provider_check;

ALTER TABLE public.ai_configs
  ADD CONSTRAINT ai_configs_provider_check CHECK (provider IN ('openai', 'anthropic', 'openrouter'));

-- 2. Modify constraint on ai_usage_log
ALTER TABLE public.ai_usage_log
  DROP CONSTRAINT IF EXISTS ai_usage_log_provider_check;

ALTER TABLE public.ai_usage_log
  ADD CONSTRAINT ai_usage_log_provider_check CHECK (provider IN ('openai', 'anthropic', 'openrouter'));
