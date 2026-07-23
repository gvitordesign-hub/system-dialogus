-- Migration: 039_remove_baileys.sql
-- Remove estruturas legadas do Baileys e consolidação da Meta WhatsApp Cloud API (Graph API v21.0)
-- Criado em: 2026-07-21

-- Remoção de tabelas legadas de sessão do Baileys se existirem
DROP TABLE IF EXISTS whatsapp_baileys_auth CASCADE;
DROP TABLE IF EXISTS whatsapp_sessions CASCADE;

-- Garantir remoção de colunas de socket legadas da tabela accounts
ALTER TABLE accounts
  DROP COLUMN IF EXISTS baileys_session_data,
  DROP COLUMN IF EXISTS qr_code_url,
  DROP COLUMN IF EXISTS socket_status;

-- Comentário explicativo na tabela accounts
COMMENT ON COLUMN accounts.whatsapp_phone_number_id IS 'Meta Cloud API v21.0 Phone Number ID';
COMMENT ON COLUMN accounts.whatsapp_access_token IS 'Meta System User Access Token Permanente';
