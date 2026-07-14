-- ============================================================
-- 029_ai_agent.sql — Configurações do Agente de IA e RAG
--
-- Permite configurar o OpenRouter, prompt de instruções e base de
-- conhecimento para respostas automáticas da IA no WhatsApp.
-- ============================================================

-- 1. TABELA DE CONFIGURAÇÃO DO AGENTE
CREATE TABLE IF NOT EXISTS agent_config (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id       uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE UNIQUE,
  enabled          boolean NOT NULL DEFAULT false,
  openrouter_key   text,                      -- Chave de API encriptada em AES-256-GCM
  model_id         text NOT NULL DEFAULT 'meta-llama/llama-3-8b-instruct:free',
  instructions     text NOT NULL DEFAULT '',  -- Prompt do sistema (instruções do agente)
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_config_account_id_idx ON agent_config (account_id);

ALTER TABLE agent_config ENABLE ROW LEVEL SECURITY;

-- SELECT: qualquer membro da conta pode ler as configurações
DROP POLICY IF EXISTS agent_config_select ON agent_config;
CREATE POLICY agent_config_select ON agent_config FOR SELECT
  USING (is_account_member(account_id));

-- INSERT/UPDATE/DELETE: apenas administradores da conta
DROP POLICY IF EXISTS agent_config_insert ON agent_config;
CREATE POLICY agent_config_insert ON agent_config FOR INSERT
  WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS agent_config_update ON agent_config;
CREATE POLICY agent_config_update ON agent_config FOR UPDATE
  USING (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS agent_config_delete ON agent_config;
CREATE POLICY agent_config_delete ON agent_config FOR DELETE
  USING (is_account_member(account_id, 'admin'));

-- Trigger para set_updated_at em agent_config
DROP TRIGGER IF EXISTS set_updated_at_agent_config ON agent_config;
CREATE TRIGGER set_updated_at_agent_config BEFORE UPDATE ON agent_config
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- 2. TABELA DA BASE DE CONHECIMENTO (RAG)
CREATE TABLE IF NOT EXISTS agent_knowledge (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title       text NOT NULL,
  content     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_knowledge_account_id_idx ON agent_knowledge (account_id);

-- Índice GIN para Busca Textual (FTS) em português
CREATE INDEX IF NOT EXISTS agent_knowledge_fts_idx ON agent_knowledge 
  USING gin(to_tsvector('portuguese', content));

ALTER TABLE agent_knowledge ENABLE ROW LEVEL SECURITY;

-- SELECT: qualquer membro da conta pode consultar a base
DROP POLICY IF EXISTS agent_knowledge_select ON agent_knowledge;
CREATE POLICY agent_knowledge_select ON agent_knowledge FOR SELECT
  USING (is_account_member(account_id));

-- INSERT/UPDATE/DELETE: administradores da conta
DROP POLICY IF EXISTS agent_knowledge_insert ON agent_knowledge;
CREATE POLICY agent_knowledge_insert ON agent_knowledge FOR INSERT
  WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS agent_knowledge_update ON agent_knowledge;
CREATE POLICY agent_knowledge_update ON agent_knowledge FOR UPDATE
  USING (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS agent_knowledge_delete ON agent_knowledge;
CREATE POLICY agent_knowledge_delete ON agent_knowledge FOR DELETE
  USING (is_account_member(account_id, 'admin'));

-- Trigger para set_updated_at em agent_knowledge
DROP TRIGGER IF EXISTS set_updated_at_agent_knowledge ON agent_knowledge;
CREATE TRIGGER set_updated_at_agent_knowledge BEFORE UPDATE ON agent_knowledge
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- 3. ADICIONAR COLUNA agent_paused NA TABELA DE CONVERSAS
ALTER TABLE conversations 
  ADD COLUMN IF NOT EXISTS agent_paused boolean NOT NULL DEFAULT false;
