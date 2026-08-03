-- ============================================================
-- G7 MENU / MENUZE — FULL SUPABASE DATABASE SCHEMA & SEED DATA
-- This file mirrors the cumulative state of all migrations.
-- Generated from migrations 001–045.
-- ============================================================

-- Reset limpo (opcional se executado em banco novo ou resetado)
-- DROP SCHEMA public CASCADE;
-- CREATE SCHEMA public;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- HELPER FUNCTIONS (must be created before tables that use them)
-- ============================================================

-- update_updated_at_column trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- is_account_member — multi-tenant RLS helper
CREATE OR REPLACE FUNCTION public.is_account_member(account_id UUID, min_role TEXT DEFAULT 'viewer')
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.user_id = auth.uid()
      AND profiles.account_id = is_account_member.account_id
      AND (
        min_role IS NULL
        OR profiles.account_role = 'owner'
        OR (min_role = 'viewer' AND profiles.account_role IN ('agent', 'admin', 'owner'))
        OR (min_role = 'agent' AND profiles.account_role IN ('agent', 'admin', 'owner'))
        OR (min_role = 'admin' AND profiles.account_role IN ('admin', 'owner'))
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- is_super_admin — super admin bypass helper
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN COALESCE(
    (SELECT is_super_admin FROM public.profiles WHERE user_id = auth.uid()),
    false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- HANDLE NEW USER — v3 (creates account + profile + branding)
-- ============================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_account_id UUID;
  v_slug TEXT;
  v_base_slug TEXT;
  v_counter INTEGER := 0;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

  -- Create base slug from full_name or email
  v_base_slug := LOWER(REGEXP_REPLACE(COALESCE(NULLIF(v_full_name, ''), SPLIT_PART(NEW.email, '@', 1), 'org'), '[^a-zA-Z0-9]+', '-', 'g'));
  v_base_slug := TRIM(BOTH '-' FROM v_base_slug);
  IF v_base_slug = '' THEN
    v_base_slug := 'org';
  END IF;

  v_slug := v_base_slug;

  WHILE EXISTS (SELECT 1 FROM public.accounts WHERE slug = v_slug) LOOP
    v_counter := v_counter + 1;
    v_slug := v_base_slug || '-' || v_counter;
  END LOOP;

  INSERT INTO public.accounts (name, owner_user_id, slug, plan_id, status)
  VALUES (
    COALESCE(NULLIF(v_full_name, ''), NEW.email, 'My account'),
    NEW.id,
    v_slug,
    (SELECT id FROM public.plans WHERE slug = 'starter' LIMIT 1),
    'active'
  )
  RETURNING id INTO v_account_id;

  INSERT INTO public.profiles (user_id, full_name, email, account_id, account_role)
  VALUES (NEW.id, v_full_name, NEW.email, v_account_id, 'owner');

  INSERT INTO public.account_branding (account_id, brand_name, accent_theme)
  VALUES (v_account_id, COALESCE(NULLIF(v_full_name, ''), NEW.email, 'My account'), 'violet');

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to bootstrap account/profile/branding for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_new_user() OWNER TO postgres;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 001_initial_schema.sql — Core tables
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  role TEXT DEFAULT 'user',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  name TEXT,
  email TEXT,
  company TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_phone ON contacts(phone);
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#3b82f6',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS contact_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(contact_id, tag_id)
);
ALTER TABLE contact_tags ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS custom_fields (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  field_type TEXT NOT NULL DEFAULT 'text',
  field_options JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE custom_fields ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS contact_custom_values (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  custom_field_id UUID NOT NULL REFERENCES custom_fields(id) ON DELETE CASCADE,
  value TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(contact_id, custom_field_id)
);
ALTER TABLE contact_custom_values ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS contact_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE contact_notes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'closed')),
  assigned_agent_id UUID,
  last_message_text TEXT,
  last_message_at TIMESTAMPTZ,
  unread_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_contact_id ON conversations(contact_id);
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('customer', 'agent', 'bot')),
  sender_id UUID,
  content_type TEXT NOT NULL DEFAULT 'text' CHECK (content_type IN ('text', 'image', 'document', 'audio', 'video', 'location', 'template')),
  content_text TEXT,
  media_url TEXT,
  template_name TEXT,
  message_id TEXT,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sending', 'sent', 'delivered', 'read', 'failed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS whatsapp_config (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number_id TEXT NOT NULL,
  waba_id TEXT,
  access_token TEXT NOT NULL,
  verify_token TEXT,
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected')),
  connected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);
ALTER TABLE whatsapp_config ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS message_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Marketing' CHECK (category IN ('Marketing', 'Utility', 'Authentication')),
  language TEXT DEFAULT 'en_US',
  header_type TEXT CHECK (header_type IN ('text', 'image', 'video', 'document')),
  header_content TEXT,
  body_text TEXT NOT NULL,
  footer_text TEXT,
  buttons JSONB,
  status TEXT DEFAULT 'Draft' CHECK (status IN ('Draft', 'Pending', 'Approved', 'Rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS pipelines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE pipelines ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS pipeline_stages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pipeline_id UUID NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#3b82f6',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE pipeline_stages ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS deals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pipeline_id UUID NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
  stage_id UUID NOT NULL REFERENCES pipeline_stages(id) ON DELETE RESTRICT,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES conversations(id),
  title TEXT NOT NULL,
  value NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  notes TEXT,
  expected_close_date DATE,
  status TEXT DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS broadcasts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_name TEXT NOT NULL,
  template_language TEXT NOT NULL DEFAULT 'en_US',
  template_variables JSONB,
  audience_filter JSONB,
  scheduled_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'failed')),
  total_recipients INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  delivered_count INTEGER DEFAULT 0,
  read_count INTEGER DEFAULT 0,
  replied_count INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE broadcasts ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS broadcast_recipients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  broadcast_id UUID NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'replied', 'failed')),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  replied_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE broadcast_recipients ENABLE ROW LEVEL SECURITY;

-- ====================================================
-- 006_automations.sql
-- ====================================================
CREATE TABLE IF NOT EXISTS automations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  trigger_type TEXT NOT NULL,
  trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  execution_count INTEGER NOT NULL DEFAULT 0,
  last_executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_automations_active_trigger ON automations(trigger_type) WHERE is_active = TRUE;
ALTER TABLE automations ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS automation_steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  automation_id UUID NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  parent_step_id UUID REFERENCES automation_steps(id) ON DELETE CASCADE,
  branch TEXT CHECK (branch IN ('yes', 'no')),
  step_type TEXT NOT NULL,
  step_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  position INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE automation_steps ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS automation_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  automation_id UUID NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  trigger_event TEXT NOT NULL,
  steps_executed JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE automation_logs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS automation_pending_executions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  automation_id UUID NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  log_id UUID REFERENCES automation_logs(id) ON DELETE CASCADE,
  parent_step_id UUID REFERENCES automation_steps(id) ON DELETE SET NULL,
  branch TEXT CHECK (branch IN ('yes', 'no')),
  next_step_position INTEGER NOT NULL,
  context JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'failed')),
  run_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE automation_pending_executions ENABLE ROW LEVEL SECURITY;

-- ====================================================
-- 010_flows.sql
-- ====================================================
CREATE TABLE IF NOT EXISTS flows (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'archived')),
  trigger_type TEXT NOT NULL DEFAULT 'keyword' CHECK (trigger_type IN ('keyword', 'contact_created', 'tag_added', 'manual')),
  trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  execution_count INTEGER NOT NULL DEFAULT 0,
  last_executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE flows ENABLE ROW LEVEL SECURITY;

-- ====================================================
-- 017_account_sharing.sql
-- ====================================================
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  max_members INTEGER NULL,
  max_contacts INTEGER NULL,
  max_messages_per_month INTEGER NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

INSERT INTO plans (slug, name, max_members, max_contacts, max_messages_per_month) VALUES
  ('starter', 'Starter', 3, 1000, 5000),
  ('pro', 'Pro', 10, 10000, 50000),
  ('enterprise', 'Enterprise', NULL, NULL, NULL)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  slug TEXT UNIQUE,
  plan_id UUID REFERENCES plans(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
  whatsapp_phone_number_id TEXT,
  whatsapp_access_token TEXT,
  business_phone TEXT,
  business_address TEXT,
  delivery_instructions TEXT,
  default_delivery_fee_cents INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;

-- Add account_id to existing entities
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE automations ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE flows ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE pipelines ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;

-- ====================================================
-- 029_ai_agent.sql & 031_ai_reply.sql
-- ====================================================
CREATE TABLE IF NOT EXISTS agent_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE UNIQUE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  agent_name TEXT NOT NULL DEFAULT 'Ana',
  model_id TEXT NOT NULL DEFAULT 'openai/gpt-4o-mini',
  instructions TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE agent_config ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- ACCOUNT-SCOPED RLS POLICIES (from migration 017+)
-- Each table that has account_id uses these standard policies:
--   SELECT: any member of the account
--   INSERT/UPDATE/DELETE: admin+ role
--   Super admin: bypass all
-- ============================================================

-- Helper for tables with a direct account_id column
DO $$ BEGIN
  -- profiles
  DROP POLICY IF EXISTS profiles_select ON profiles;
  DROP POLICY IF EXISTS profiles_modify ON profiles;
  DROP POLICY IF EXISTS profiles_super_admin_all ON profiles;
  CREATE POLICY profiles_select ON profiles FOR SELECT USING (auth.uid() = user_id OR is_account_member(account_id));
  CREATE POLICY profiles_modify ON profiles FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  CREATE POLICY profiles_super_admin_all ON profiles FOR ALL USING (is_super_admin());

  -- accounts
  DROP POLICY IF EXISTS accounts_select ON accounts;
  DROP POLICY IF EXISTS accounts_modify ON accounts;
  DROP POLICY IF EXISTS accounts_super_admin_all ON accounts;
  CREATE POLICY accounts_select ON accounts FOR SELECT USING (is_account_member(id));
  CREATE POLICY accounts_modify ON accounts FOR ALL USING (is_account_member(id, 'admin'));
  CREATE POLICY accounts_super_admin_all ON accounts FOR ALL USING (is_super_admin());

  -- contacts
  DROP POLICY IF EXISTS contacts_select ON contacts;
  DROP POLICY IF EXISTS contacts_modify ON contacts;
  DROP POLICY IF EXISTS contacts_super_admin_all ON contacts;
  CREATE POLICY contacts_select ON contacts FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY contacts_modify ON contacts FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY contacts_super_admin_all ON contacts FOR ALL USING (is_super_admin());

  -- conversations
  DROP POLICY IF EXISTS conversations_select ON conversations;
  DROP POLICY IF EXISTS conversations_modify ON conversations;
  DROP POLICY IF EXISTS conversations_super_admin_all ON conversations;
  CREATE POLICY conversations_select ON conversations FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY conversations_modify ON conversations FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY conversations_super_admin_all ON conversations FOR ALL USING (is_super_admin());

  -- messages
  DROP POLICY IF EXISTS messages_select ON messages;
  DROP POLICY IF EXISTS messages_modify ON messages;
  DROP POLICY IF EXISTS messages_super_admin_all ON messages;
  CREATE POLICY messages_select ON messages FOR SELECT USING (EXISTS (SELECT 1 FROM conversations WHERE conversations.id = conversation_id AND is_account_member(conversations.account_id)));
  CREATE POLICY messages_modify ON messages FOR ALL USING (EXISTS (SELECT 1 FROM conversations WHERE conversations.id = conversation_id AND is_account_member(conversations.account_id, 'admin')));
  CREATE POLICY messages_super_admin_all ON messages FOR ALL USING (is_super_admin());

  -- automations
  DROP POLICY IF EXISTS automations_select ON automations;
  DROP POLICY IF EXISTS automations_modify ON automations;
  DROP POLICY IF EXISTS automations_super_admin_all ON automations;
  CREATE POLICY automations_select ON automations FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY automations_modify ON automations FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY automations_super_admin_all ON automations FOR ALL USING (is_super_admin());

  -- flows
  DROP POLICY IF EXISTS flows_select ON flows;
  DROP POLICY IF EXISTS flows_modify ON flows;
  DROP POLICY IF EXISTS flows_super_admin_all ON flows;
  CREATE POLICY flows_select ON flows FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY flows_modify ON flows FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY flows_super_admin_all ON flows FOR ALL USING (is_super_admin());

  -- pipelines
  DROP POLICY IF EXISTS pipelines_select ON pipelines;
  DROP POLICY IF EXISTS pipelines_modify ON pipelines;
  DROP POLICY IF EXISTS pipelines_super_admin_all ON pipelines;
  CREATE POLICY pipelines_select ON pipelines FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY pipelines_modify ON pipelines FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY pipelines_super_admin_all ON pipelines FOR ALL USING (is_super_admin());

  -- deals
  DROP POLICY IF EXISTS deals_select ON deals;
  DROP POLICY IF EXISTS deals_modify ON deals;
  DROP POLICY IF EXISTS deals_super_admin_all ON deals;
  CREATE POLICY deals_select ON deals FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY deals_modify ON deals FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY deals_super_admin_all ON deals FOR ALL USING (is_super_admin());

  -- whatsapp_config
  DROP POLICY IF EXISTS whatsapp_config_select ON whatsapp_config;
  DROP POLICY IF EXISTS whatsapp_config_modify ON whatsapp_config;
  DROP POLICY IF EXISTS whatsapp_config_super_admin_all ON whatsapp_config;
  CREATE POLICY whatsapp_config_select ON whatsapp_config FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY whatsapp_config_modify ON whatsapp_config FOR ALL USING (is_account_member(account_id, 'admin'));
  CREATE POLICY whatsapp_config_super_admin_all ON whatsapp_config FOR ALL USING (is_super_admin());

  -- tags
  DROP POLICY IF EXISTS tags_select ON tags;
  DROP POLICY IF EXISTS tags_modify ON tags;
  CREATE POLICY tags_select ON tags FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY tags_modify ON tags FOR ALL USING (is_account_member(account_id, 'admin'));

  -- quick_replies
  DROP POLICY IF EXISTS quick_replies_select ON quick_replies;
  DROP POLICY IF EXISTS quick_replies_modify ON quick_replies;
  DROP POLICY IF EXISTS quick_replies_super_admin_all ON quick_replies;
  CREATE POLICY quick_replies_select ON quick_replies FOR SELECT USING (is_account_member(account_id));
  CREATE POLICY quick_replies_modify ON quick_replies FOR ALL USING (is_account_member(account_id, 'agent'));
  CREATE POLICY quick_replies_super_admin_all ON quick_replies FOR ALL USING (is_super_admin());
END $$;

-- ============================================================
-- 042_delivery_schema.sql
-- ============================================================

-- ============================================================
-- SEED DATA
-- ============================================================
ALTER TABLE plans ADD COLUMN IF NOT EXISTS max_menu_items INTEGER NULL;

CREATE TABLE IF NOT EXISTS menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  ingredients TEXT,
  image_url TEXT,
  is_available BOOLEAN NOT NULL DEFAULT true,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('new', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled')),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  delivery_fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_cents >= 0),
  delivery_address TEXT,
  delivery_neighborhood TEXT,
  payment_method TEXT NOT NULL DEFAULT 'delivery',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  notes TEXT
);
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS delivery_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
  min_order_cents INTEGER NOT NULL DEFAULT 0 CHECK (min_order_cents >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE delivery_areas ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS business_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(account_id, day_of_week)
);
ALTER TABLE business_hours ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  description TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE order_events ENABLE ROW LEVEL SECURITY;

-- ====================================================
-- SEED DATA
-- ====================================================
INSERT INTO accounts (id, name, slug, status)
VALUES ('c1e84606-4444-4444-4444-444444444444', 'Pizzaria do Mario', 'mario-pizza', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO business_hours (account_id, day_of_week, open_time, close_time, is_closed)
VALUES
  ('c1e84606-4444-4444-4444-444444444444', 0, '18:00', '23:30', false),
  ('c1e84606-4444-4444-4444-444444444444', 1, '18:00', '23:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 2, '18:00', '23:00', false),
  ('c1e84606-4444-4444-4444-444444444444', 3, '18:00', '23:00', false),
  ('c1e84606-4444-4444-4444-444444444444', 4, '18:00', '23:00', false),
  ('c1e84606-4444-4444-4444-444444444444', 5, '18:00', '23:59', false),
  ('c1e84606-4444-4444-4444-444444444444', 6, '18:00', '23:59', false)
ON CONFLICT (account_id, day_of_week) DO UPDATE 
SET open_time = EXCLUDED.open_time, close_time = EXCLUDED.close_time, is_closed = EXCLUDED.is_closed;

INSERT INTO delivery_areas (id, account_id, name, fee_cents, min_order_cents, is_active)
VALUES
  ('a1111111-1111-4111-8111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'Centro', 500, 2000, true),
  ('a2222222-2222-4222-8222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'Bairro Novo', 800, 3000, true),
  ('a3333333-3333-4333-8333-333333333333', 'c1e84606-4444-4444-4444-444444444444', 'Zona Industrial', 1200, 4000, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu_categories (id, account_id, name, description, position, is_active)
VALUES
  ('c1111111-1111-4111-8111-111111111111', 'c1e84606-4444-4444-4444-444444444444', '🍕 Pizzas', 'Pizzas artesanais assadas no forno a lenha', 1, true),
  ('c2222222-2222-4222-8222-222222222222', 'c1e84606-4444-4444-4444-444444444444', '🥤 Bebidas', 'Sucos, refrigerantes e cervejas', 2, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu_items (id, account_id, category_id, name, description, price_cents, ingredients, is_available, position)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'c1111111-1111-4111-8111-111111111111', 'Margherita', 'Molho de tomate, mussarela, manjericão fresco e azeite', 3500, 'molho, mussarela, manjericão', true, 1),
  ('22222222-2222-4222-8222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'c1111111-1111-4111-8111-111111111111', 'Calabresa', 'Molho de tomate, mussarela, calabresa fatiada e cebola', 3800, 'molho, mussarela, calabresa, cebola', true, 2),
  ('33333333-3333-4333-8333-333333333333', 'c1e84606-4444-4444-4444-444444444444', 'c2222222-2222-4222-8222-222222222222', 'Coca-Cola Lata', 'Refrigerante 350ml', 600, '', true, 1),
  ('44444444-4444-4444-8444-444444444444', 'c1e84606-4444-4444-4444-444444444444', 'c2222222-2222-4222-8222-222222222222', 'Guaraná Antarctica', 'Refrigerante 350ml', 550, '', true, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO agent_config (id, account_id, enabled, model_id, instructions, agent_name)
VALUES (
  'a8e84606-4444-4444-4444-444444444444',
  'c1e84606-4444-4444-4444-444444444444',
  true,
  'openai/gpt-4o-mini',
  'Você é um assistente de delivery focado em registrar o pedido de forma simpática e rápida.',
  'Ana'
) ON CONFLICT (account_id) DO UPDATE 
SET agent_name = 'Ana', enabled = true;
