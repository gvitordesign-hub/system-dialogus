-- Migration: 038_whatsapp_meta_api.sql
-- Adiciona colunas para a Meta WhatsApp Cloud API (Graph API v21.0) na tabela accounts
-- Criado em: 2026-07-21

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS whatsapp_phone_number_id TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_waba_id TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_access_token TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_app_secret TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_display_phone_number TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_verified_name TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_quality_rating TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_configured BOOLEAN NOT NULL DEFAULT false,
  -- Campo documental: o token real de validação do webhook GET é a env var META_WEBHOOK_VERIFY_TOKEN
  ADD COLUMN IF NOT EXISTS whatsapp_webhook_verify_token TEXT;

-- Tabela de deduplicação para evitar re-processamento de webhooks duplicados da Meta
CREATE TABLE IF NOT EXISTS whatsapp_processed_messages (
  wa_message_id TEXT PRIMARY KEY,
  account_id UUID REFERENCES accounts(id) ON DELETE CASCADE,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para acelerar a limpeza de mensagens antigas, se necessário
CREATE INDEX IF NOT EXISTS idx_whatsapp_processed_messages_processed_at 
  ON whatsapp_processed_messages(processed_at);

-- Função helper para buscar dados de conexão da account pelo phone_number_id
CREATE OR REPLACE FUNCTION get_account_by_phone_number_id(p_phone_number_id TEXT)
RETURNS TABLE (
  id UUID,
  name TEXT,
  whatsapp_phone_number_id TEXT,
  whatsapp_waba_id TEXT,
  whatsapp_access_token TEXT,
  whatsapp_app_secret TEXT,
  whatsapp_display_phone_number TEXT,
  whatsapp_verified_name TEXT,
  whatsapp_quality_rating TEXT,
  whatsapp_configured BOOLEAN
) 
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT 
    a.id,
    a.name,
    a.whatsapp_phone_number_id,
    a.whatsapp_waba_id,
    a.whatsapp_access_token,
    a.whatsapp_app_secret,
    a.whatsapp_display_phone_number,
    a.whatsapp_verified_name,
    a.whatsapp_quality_rating,
    a.whatsapp_configured
  FROM accounts a
  WHERE a.whatsapp_phone_number_id = p_phone_number_id
    AND a.whatsapp_configured = true
  LIMIT 1;
$$;
