-- ============================================================
-- 030_super_admin.sql — Super Admin Schema & Global Policies
--
-- Adds global super admin role to profiles and sets up security
-- bypass policies to grant access to the admin dashboard.
-- ============================================================

-- 1. ADD COLUMN TO PROFILES
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS is_super_admin boolean DEFAULT false NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_super_admin ON public.profiles(is_super_admin) WHERE is_super_admin = true;

-- 2. HELPER FUNCTION TO DETECT SUPER ADMIN SESSIONS
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM public.profiles WHERE user_id = auth.uid()),
    false
  );
$$;

ALTER FUNCTION public.is_super_admin() OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;

-- 3. GLOBAL RLS BYPASS POLICIES FOR SUPER ADMINS
-- We add policies allowing the Super Admin to read/write across all key tables.

-- ACCOUNTS
DROP POLICY IF EXISTS accounts_super_admin_all ON public.accounts;
CREATE POLICY accounts_super_admin_all ON public.accounts FOR ALL USING (public.is_super_admin());

-- PROFILES
DROP POLICY IF EXISTS profiles_super_admin_all ON public.profiles;
CREATE POLICY profiles_super_admin_all ON public.profiles FOR ALL USING (public.is_super_admin());

-- CONTACTS
DROP POLICY IF EXISTS contacts_super_admin_all ON public.contacts;
CREATE POLICY contacts_super_admin_all ON public.contacts FOR ALL USING (public.is_super_admin());

-- CONVERSATIONS
DROP POLICY IF EXISTS conversations_super_admin_all ON public.conversations;
CREATE POLICY conversations_super_admin_all ON public.conversations FOR ALL USING (public.is_super_admin());

-- MESSAGES
DROP POLICY IF EXISTS messages_super_admin_all ON public.messages;
CREATE POLICY messages_super_admin_all ON public.messages FOR ALL USING (public.is_super_admin());

-- WHATSAPP_CONFIG
DROP POLICY IF EXISTS whatsapp_config_super_admin_all ON public.whatsapp_config;
CREATE POLICY whatsapp_config_super_admin_all ON public.whatsapp_config FOR ALL USING (public.is_super_admin());

-- PIPELINES
DROP POLICY IF EXISTS pipelines_super_admin_all ON public.pipelines;
CREATE POLICY pipelines_super_admin_all ON public.pipelines FOR ALL USING (public.is_super_admin());

-- DEALS
DROP POLICY IF EXISTS deals_super_admin_all ON public.deals;
CREATE POLICY deals_super_admin_all ON public.deals FOR ALL USING (public.is_super_admin());

-- AUTOMATIONS
DROP POLICY IF EXISTS automations_super_admin_all ON public.automations;
CREATE POLICY automations_super_admin_all ON public.automations FOR ALL USING (public.is_super_admin());

-- FLOWS
DROP POLICY IF EXISTS flows_super_admin_all ON public.flows;
CREATE POLICY flows_super_admin_all ON public.flows FOR ALL USING (public.is_super_admin());

-- API KEYS
DROP POLICY IF EXISTS api_keys_super_admin_all ON public.api_keys;
CREATE POLICY api_keys_super_admin_all ON public.api_keys FOR ALL USING (public.is_super_admin());
