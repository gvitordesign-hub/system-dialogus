-- ============================================================
-- 038_saas_schema.sql — SaaS Subscription plans and White-label branding
--
-- Introduces plan constraints, account branding and extends the
-- accounts table with Stripe metrics and slug.
-- ============================================================

-- 1. CREATE PLANS TABLE
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  price NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BRL',
  interval TEXT NOT NULL DEFAULT 'month',
  features JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS and add policies
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plans_select ON public.plans;
CREATE POLICY plans_select ON public.plans FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS plans_super_admin_all ON public.plans;
CREATE POLICY plans_super_admin_all ON public.plans FOR ALL USING (public.is_super_admin());

DROP TRIGGER IF EXISTS set_updated_at ON public.plans;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 2. SEED DEFAULT PLANS
INSERT INTO public.plans (id, name, price, interval, features) VALUES
  ('4b18c650-705a-4467-bc1a-5b1234567890', 'Starter', 49.00, 'month', '["contacts:1000", "users:3", "integrations:1"]'::jsonb),
  ('5c29d760-816b-5578-cd2b-6b2345678901', 'Pro', 149.00, 'month', '["contacts:10000", "users:10", "integrations:3", "ai_agent:true"]'::jsonb),
  ('6d3ae870-927c-6689-de3c-7c3456789012', 'Enterprise', 299.00, 'month', '["contacts:999999", "users:99", "integrations:99", "ai_agent:true", "whitelabel:true"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 3. EXTEND ACCOUNTS TABLE
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'trialing', 'canceled')),
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;

-- Backfill slugs for any existing accounts to avoid empty unique values
UPDATE public.accounts
SET slug = LOWER(REGEXP_REPLACE(name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || SUBSTRING(id::text, 1, 8)
WHERE slug IS NULL;

-- Default new accounts to Starter plan
UPDATE public.accounts
SET plan_id = '4b18c650-705a-4467-bc1a-5b1234567890'
WHERE plan_id IS NULL;

-- 4. CREATE ACCOUNT BRANDING TABLE
CREATE TABLE IF NOT EXISTS public.account_branding (
  account_id UUID PRIMARY KEY REFERENCES public.accounts(id) ON DELETE CASCADE,
  brand_name TEXT,
  accent_theme TEXT DEFAULT 'violet',
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS and add policies
ALTER TABLE public.account_branding ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_branding_select ON public.account_branding;
CREATE POLICY account_branding_select ON public.account_branding FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS account_branding_modify ON public.account_branding;
CREATE POLICY account_branding_modify ON public.account_branding FOR ALL
  USING (public.is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS account_branding_super_admin_all ON public.account_branding;
CREATE POLICY account_branding_super_admin_all ON public.account_branding FOR ALL
  USING (public.is_super_admin());

DROP TRIGGER IF EXISTS set_updated_at ON public.account_branding;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.account_branding
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Backfill default branding for any existing accounts
INSERT INTO public.account_branding (account_id, brand_name, accent_theme)
SELECT id, name, 'violet'
FROM public.accounts
ON CONFLICT (account_id) DO NOTHING;

-- 5. REVISE handle_new_user TRIGGER FUNCTION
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
  
  -- Ensure base slug isn't empty or trailing dash
  v_base_slug := TRIM(BOTH '-' FROM v_base_slug);
  IF v_base_slug = '' THEN
    v_base_slug := 'org';
  END IF;

  v_slug := v_base_slug;

  -- Ensure slug uniqueness
  WHILE EXISTS (SELECT 1 FROM public.accounts WHERE slug = v_slug) LOOP
    v_counter := v_counter + 1;
    v_slug := v_base_slug || '-' || v_counter;
  END LOOP;

  -- Insert account with Starter plan and unique slug
  INSERT INTO public.accounts (name, owner_user_id, slug, plan_id, status)
  VALUES (
    COALESCE(NULLIF(v_full_name, ''), NEW.email, 'My account'), 
    NEW.id, 
    v_slug, 
    '4b18c650-705a-4467-bc1a-5b1234567890', -- Starter plan ID
    'active'
  )
  RETURNING id INTO v_account_id;

  -- Insert profile
  INSERT INTO public.profiles (user_id, full_name, email, account_id, account_role)
  VALUES (NEW.id, v_full_name, NEW.email, v_account_id, 'owner');

  -- Insert default branding
  INSERT INTO public.account_branding (account_id, brand_name, accent_theme)
  VALUES (v_account_id, COALESCE(NULLIF(v_full_name, ''), NEW.email, 'My account'), 'violet');

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to bootstrap account/profile/branding for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;
