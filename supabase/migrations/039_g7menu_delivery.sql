-- ============================================================
-- 039_g7menu_delivery.sql — G7 Menu: delivery schema
-- ============================================================

-- MENU CATEGORIES
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  emoji TEXT DEFAULT '🍕',
  position INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'menu_categories_member_read') THEN
    CREATE POLICY menu_categories_member_read ON public.menu_categories FOR SELECT
      USING (public.is_account_member(account_id, 'viewer'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'menu_categories_admin_write') THEN
    CREATE POLICY menu_categories_admin_write ON public.menu_categories FOR ALL
      USING (public.is_account_member(account_id, 'admin'));
  END IF;
END $$;

-- MENU ITEMS
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price_cents INT NOT NULL DEFAULT 0,
  image TEXT,
  position INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'menu_items_member_read') THEN
    CREATE POLICY menu_items_member_read ON public.menu_items FOR SELECT
      USING (public.is_account_member(account_id, 'viewer'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'menu_items_admin_write') THEN
    CREATE POLICY menu_items_admin_write ON public.menu_items FOR ALL
      USING (public.is_account_member(account_id, 'admin'));
  END IF;
END $$;

-- ORDERS
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE order_status AS ENUM (
      'pending', 'confirmed', 'preparing',
      'out_for_delivery', 'delivered', 'cancelled'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT,
  delivery_fee_cents INT NOT NULL DEFAULT 0,
  total_cents INT NOT NULL DEFAULT 0,
  status order_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  ai_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'orders_member_read') THEN
    CREATE POLICY orders_member_read ON public.orders FOR SELECT
      USING (public.is_account_member(account_id, 'viewer'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'orders_admin_write') THEN
    CREATE POLICY orders_admin_write ON public.orders FOR ALL
      USING (public.is_account_member(account_id, 'admin'));
  END IF;
END $$;

-- ORDER ITEMS
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price_cents INT NOT NULL DEFAULT 0,
  notes TEXT
);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'order_items_member_read') THEN
    CREATE POLICY order_items_member_read ON public.order_items FOR SELECT
      USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_account_member(o.account_id, 'viewer')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'order_items_admin_write') THEN
    CREATE POLICY order_items_admin_write ON public.order_items FOR ALL
      USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_account_member(o.account_id, 'admin')));
  END IF;
END $$;

-- DELIVERY AREAS
CREATE TABLE IF NOT EXISTS public.delivery_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  fee_cents INT NOT NULL DEFAULT 0,
  min_order_cents INT NOT NULL DEFAULT 0,
  estimated_minutes INT NOT NULL DEFAULT 30,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.delivery_areas ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'delivery_areas_member_read') THEN
    CREATE POLICY delivery_areas_member_read ON public.delivery_areas FOR SELECT
      USING (public.is_account_member(account_id, 'viewer'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'delivery_areas_admin_write') THEN
    CREATE POLICY delivery_areas_admin_write ON public.delivery_areas FOR ALL
      USING (public.is_account_member(account_id, 'admin'));
  END IF;
END $$;

-- BUSINESS HOURS
CREATE TABLE IF NOT EXISTS public.business_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time TIME NOT NULL DEFAULT '08:00',
  close_time TIME NOT NULL DEFAULT '22:00',
  is_open BOOLEAN NOT NULL DEFAULT true,
  UNIQUE(account_id, day_of_week)
);

ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'business_hours_member_read') THEN
    CREATE POLICY business_hours_member_read ON public.business_hours FOR SELECT
      USING (public.is_account_member(account_id, 'viewer'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'business_hours_admin_write') THEN
    CREATE POLICY business_hours_admin_write ON public.business_hours FOR ALL
      USING (public.is_account_member(account_id, 'admin'));
  END IF;
END $$;

-- ORDER EVENTS (log de auditoria)
CREATE TABLE IF NOT EXISTS public.order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'order_events_member_read') THEN
    CREATE POLICY order_events_member_read ON public.order_events FOR SELECT
      USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_account_member(o.account_id, 'viewer')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'order_events_admin_write') THEN
    CREATE POLICY order_events_admin_write ON public.order_events FOR ALL
      USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_account_member(o.account_id, 'admin')));
  END IF;
END $$;

-- ÍNDICES
CREATE INDEX IF NOT EXISTS idx_menu_categories_account ON public.menu_categories(account_id, position);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON public.menu_items(category_id, position);
CREATE INDEX IF NOT EXISTS idx_menu_items_account ON public.menu_items(account_id, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_account ON public.orders(account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(account_id, status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_delivery_areas_account ON public.delivery_areas(account_id);
CREATE INDEX IF NOT EXISTS idx_business_hours_account ON public.business_hours(account_id);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON public.order_events(order_id);
