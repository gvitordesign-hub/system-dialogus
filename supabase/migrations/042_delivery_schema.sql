-- ============================================================
-- Migration 042_delivery_schema
-- SaaS Multi-Tenant Delivery Schema for DELIVERY Platform
-- ============================================================

-- 1. ALTER EXISTING TABLES
-- Add agent_name to agent_config
ALTER TABLE public.agent_config
  ADD COLUMN IF NOT EXISTS agent_name TEXT NOT NULL DEFAULT 'Ana';

-- Add delivery fields to accounts (uses existing name for establishment name)
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS business_phone TEXT,
  ADD COLUMN IF NOT EXISTS business_address TEXT,
  ADD COLUMN IF NOT EXISTS delivery_instructions TEXT,
  ADD COLUMN IF NOT EXISTS default_delivery_fee_cents INTEGER NOT NULL DEFAULT 0;

-- Add max_menu_items to plans
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS max_menu_items INTEGER NULL;

-- 2. CREATE NEW TABLES
-- MENU CATEGORIES
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- MENU ITEMS
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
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

-- ORDERS
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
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

-- ORDER ITEMS
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  notes TEXT
);

-- DELIVERY AREAS
CREATE TABLE IF NOT EXISTS public.delivery_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
  min_order_cents INTEGER NOT NULL DEFAULT 0 CHECK (min_order_cents >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- BUSINESS HOURS
CREATE TABLE IF NOT EXISTS public.business_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(account_id, day_of_week)
);

-- ORDER EVENTS
CREATE TABLE IF NOT EXISTS public.order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  description TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_orders_account_status ON public.orders(account_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_contact ON public.orders(contact_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_account ON public.menu_items(account_id, category_id);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON public.order_events(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_menu_item ON public.order_items(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_business_hours_account ON public.business_hours(account_id);
CREATE INDEX IF NOT EXISTS idx_delivery_areas_account ON public.delivery_areas(account_id);

-- 4. ROW LEVEL SECURITY (RLS)
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;

-- SELECT policies (viewer+)
CREATE POLICY menu_categories_select ON public.menu_categories FOR SELECT USING (public.is_account_member(account_id));
CREATE POLICY menu_items_select ON public.menu_items FOR SELECT USING (public.is_account_member(account_id));
CREATE POLICY orders_select ON public.orders FOR SELECT USING (public.is_account_member(account_id));
CREATE POLICY order_items_select ON public.order_items FOR SELECT USING (public.is_account_member(account_id));
CREATE POLICY delivery_areas_select ON public.delivery_areas FOR SELECT USING (public.is_account_member(account_id));
CREATE POLICY business_hours_select ON public.business_hours FOR SELECT USING (public.is_account_member(account_id));
CREATE POLICY order_events_select ON public.order_events FOR SELECT USING (EXISTS (
  SELECT 1 FROM public.orders WHERE public.orders.id = order_id AND public.is_account_member(public.orders.account_id)
));

-- ALL write policies (admin+)
CREATE POLICY menu_categories_write ON public.menu_categories FOR ALL USING (public.is_account_member(account_id, 'admin'));
CREATE POLICY menu_items_write ON public.menu_items FOR ALL USING (public.is_account_member(account_id, 'admin'));
CREATE POLICY orders_write ON public.orders FOR ALL USING (public.is_account_member(account_id, 'admin'));
CREATE POLICY order_items_write ON public.order_items FOR ALL USING (public.is_account_member(account_id, 'admin'));
CREATE POLICY delivery_areas_write ON public.delivery_areas FOR ALL USING (public.is_account_member(account_id, 'admin'));
CREATE POLICY business_hours_write ON public.business_hours FOR ALL USING (public.is_account_member(account_id, 'admin'));
CREATE POLICY order_events_write ON public.order_events FOR ALL USING (EXISTS (
  SELECT 1 FROM public.orders WHERE public.orders.id = order_id AND public.is_account_member(public.orders.account_id, 'admin')
));

-- Super Admin bypass policies
CREATE POLICY menu_categories_super_admin_all ON public.menu_categories FOR ALL USING (public.is_super_admin());
CREATE POLICY menu_items_super_admin_all ON public.menu_items FOR ALL USING (public.is_super_admin());
CREATE POLICY orders_super_admin_all ON public.orders FOR ALL USING (public.is_super_admin());
CREATE POLICY order_items_super_admin_all ON public.order_items FOR ALL USING (public.is_super_admin());
CREATE POLICY delivery_areas_super_admin_all ON public.delivery_areas FOR ALL USING (public.is_super_admin());
CREATE POLICY business_hours_super_admin_all ON public.business_hours FOR ALL USING (public.is_super_admin());
CREATE POLICY order_events_super_admin_all ON public.order_events FOR ALL USING (public.is_super_admin());

-- 5. RPC FUNCTIONS
-- create_order RPC
CREATE OR REPLACE FUNCTION public.create_order(
  p_account_id UUID,
  p_contact_id UUID,
  p_conversation_id UUID,
  p_items JSONB,
  p_delivery_address TEXT,
  p_delivery_neighborhood TEXT,
  p_delivery_fee_cents INT,
  p_total_cents INT,
  p_notes TEXT DEFAULT ''
) RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order public.orders;
  v_item JSONB;
  v_item_name TEXT;
  v_unit_price INT;
BEGIN
  -- Insert the order
  INSERT INTO public.orders (
    account_id,
    contact_id,
    conversation_id,
    status,
    total_cents,
    delivery_fee_cents,
    delivery_address,
    delivery_neighborhood,
    payment_method,
    notes
  ) VALUES (
    p_account_id,
    p_contact_id,
    p_conversation_id,
    'new',
    p_total_cents,
    p_delivery_fee_cents,
    p_delivery_address,
    p_delivery_neighborhood,
    'delivery',
    p_notes
  ) RETURNING * INTO v_order;

  -- Insert order items from JSONB
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    -- Fetch the menu item name and price for the snapshot
    SELECT name, price_cents INTO v_item_name, v_unit_price
    FROM public.menu_items
    WHERE id = (v_item->>'menu_item_id')::UUID;

    -- Fallback if menu item was deleted or not found
    IF v_item_name IS NULL THEN
      v_item_name := 'Item Desconhecido';
      v_unit_price := 0;
    END IF;

    INSERT INTO public.order_items (
      account_id,
      order_id,
      menu_item_id,
      item_name,
      quantity,
      unit_price_cents,
      total_cents,
      notes
    ) VALUES (
      p_account_id,
      v_order.id,
      (v_item->>'menu_item_id')::UUID,
      v_item_name,
      (v_item->>'quantity')::INT,
      v_unit_price,
      (v_unit_price * (v_item->>'quantity')::INT),
      COALESCE(v_item->>'notes', '')
    );
  END LOOP;

  -- Create event
  INSERT INTO public.order_events (
    order_id,
    event_type,
    description,
    metadata
  ) VALUES (
    v_order.id,
    'created',
    'Pedido criado via WhatsApp pelo agente de delivery.',
    jsonb_build_object('created_at', NOW())
  );

  RETURN v_order;
END;
$$;

ALTER FUNCTION public.create_order(UUID, UUID, UUID, JSONB, TEXT, TEXT, INT, INT, TEXT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.create_order(UUID, UUID, UUID, JSONB, TEXT, TEXT, INT, INT, TEXT) TO authenticated, service_role;

-- get_today_orders RPC
CREATE OR REPLACE FUNCTION public.get_today_orders(p_account_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  SELECT json_agg(t) INTO v_result
  FROM (
    SELECT 
      o.id,
      o.status,
      o.total_cents,
      o.delivery_fee_cents,
      o.delivery_address,
      o.delivery_neighborhood,
      o.created_at,
      o.notes,
      c.name as customer_name,
      c.phone as customer_phone,
      (
        SELECT json_agg(item)
        FROM (
          SELECT id, item_name, quantity, unit_price_cents, total_cents, notes
          FROM public.order_items
          WHERE order_id = o.id
        ) item
      ) as items
    FROM public.orders o
    LEFT JOIN public.contacts c ON o.contact_id = c.id
    WHERE o.account_id = p_account_id
      AND o.created_at >= CURRENT_DATE
    ORDER BY o.created_at DESC
  ) t;
  
  RETURN COALESCE(v_result, '[]'::JSON);
END;
$$;

ALTER FUNCTION public.get_today_orders(UUID) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.get_today_orders(UUID) TO authenticated, service_role;

-- get_dashboard_metrics RPC
CREATE OR REPLACE FUNCTION public.get_dashboard_metrics(p_account_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_orders_today INT;
  v_revenue_today INT;
  v_pending_orders INT;
  v_ticket_avg INT;
  v_orders_month INT;
BEGIN
  -- Orders today
  SELECT COALESCE(COUNT(*), 0) INTO v_orders_today
  FROM public.orders
  WHERE account_id = p_account_id
    AND created_at >= CURRENT_DATE;

  -- Revenue today (total + delivery fee)
  SELECT COALESCE(SUM(total_cents), 0) INTO v_revenue_today
  FROM public.orders
  WHERE account_id = p_account_id
    AND created_at >= CURRENT_DATE
    AND status != 'cancelled';

  -- Pending orders (new, confirmed, preparing, out_for_delivery)
  SELECT COALESCE(COUNT(*), 0) INTO v_pending_orders
  FROM public.orders
  WHERE account_id = p_account_id
    AND status IN ('new', 'confirmed', 'preparing', 'out_for_delivery');

  -- Ticket average today
  IF v_orders_today > 0 THEN
    v_ticket_avg := v_revenue_today / v_orders_today;
  ELSE
    v_ticket_avg := 0;
  END IF;

  -- Orders this month (since 1st day of month)
  SELECT COALESCE(COUNT(*), 0) INTO v_orders_month
  FROM public.orders
  WHERE account_id = p_account_id
    AND created_at >= date_trunc('month', CURRENT_DATE);

  RETURN json_build_object(
    'orders_today', v_orders_today,
    'revenue_today_cents', v_revenue_today,
    'pending_orders', v_pending_orders,
    'ticket_average_cents', v_ticket_avg,
    'orders_this_month', v_orders_month
  );
END;
$$;

ALTER FUNCTION public.get_dashboard_metrics(UUID) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.get_dashboard_metrics(UUID) TO authenticated, service_role;

-- get_customer_order_history RPC
CREATE OR REPLACE FUNCTION public.get_customer_order_history(p_account_id UUID, p_contact_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  SELECT json_agg(t) INTO v_result
  FROM (
    SELECT 
      o.id,
      o.status,
      o.total_cents,
      o.delivery_fee_cents,
      o.created_at,
      (
        SELECT json_agg(item)
        FROM (
          SELECT item_name, quantity, unit_price_cents, total_cents
          FROM public.order_items
          WHERE order_id = o.id
        ) item
      ) as items
    FROM public.orders o
    WHERE o.account_id = p_account_id
      AND o.contact_id = p_contact_id
    ORDER BY o.created_at DESC
    LIMIT 3
  ) t;
  
  RETURN COALESCE(v_result, '[]'::JSON);
END;
$$;

ALTER FUNCTION public.get_customer_order_history(UUID, UUID) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.get_customer_order_history(UUID, UUID) TO authenticated, service_role;

-- 6. AUTO-UPDATE TRIGGERS FOR updated_at COLUMNS
DROP TRIGGER IF EXISTS set_updated_at_menu_categories ON public.menu_categories;
CREATE TRIGGER set_updated_at_menu_categories
  BEFORE UPDATE ON public.menu_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS set_updated_at_menu_items ON public.menu_items;
CREATE TRIGGER set_updated_at_menu_items
  BEFORE UPDATE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS set_updated_at_orders ON public.orders;
CREATE TRIGGER set_updated_at_orders
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
