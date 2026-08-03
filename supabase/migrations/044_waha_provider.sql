-- 040_waha_provider.sql — Adiciona suporte ao provedor WAHA (WhatsApp HTTP API - QR Code)

ALTER TABLE whatsapp_config
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'meta' CHECK (provider IN ('meta', 'waha')),
  ADD COLUMN IF NOT EXISTS waha_api_url TEXT,
  ADD COLUMN IF NOT EXISTS waha_session TEXT,
  ADD COLUMN IF NOT EXISTS waha_api_key TEXT;

COMMENT ON COLUMN whatsapp_config.provider IS 'Provedor do WhatsApp: meta (Cloud API Oficial) ou waha (NOWEB QR Code)';
COMMENT ON COLUMN whatsapp_config.waha_api_url IS 'URL base do servidor WAHA (ex: https://waha.meudominio.com)';
COMMENT ON COLUMN whatsapp_config.waha_session IS 'Nome da sessão no WAHA (ex: default)';
