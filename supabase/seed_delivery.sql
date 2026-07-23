-- ============================================================
-- Seed file for DELIVERY Platform test data
-- File: supabase/seed_delivery.sql
-- ============================================================

-- 1. UPDATE DEFAULT PLANS WITH MENU ITEM LIMITS
UPDATE public.plans SET max_menu_items = 50 WHERE slug = 'starter';
UPDATE public.plans SET max_menu_items = 200 WHERE slug = 'pro';
UPDATE public.plans SET max_menu_items = NULL WHERE slug = 'enterprise';

-- 2. INSERT TEST ACCOUNT (PIZZA DO MARIO)
INSERT INTO public.accounts (id, name, slug, plan_id, status)
VALUES (
  'c1e84606-4444-4444-4444-444444444444',
  'Pizzaria do Mario',
  'mario-pizza',
  '5c29d760-816b-5578-cd2b-6b2345678901', -- Pro Plan
  'active'
) ON CONFLICT (id) DO NOTHING;

-- Update account with delivery metadata
UPDATE public.accounts
SET 
  business_phone = '+5511999999999',
  business_address = 'Rua das Flores, 123 - Centro',
  delivery_instructions = 'Entregar na portaria se for apartamento.',
  default_delivery_fee_cents = 500
WHERE id = 'c1e84606-4444-4444-4444-444444444444';

-- 3. INSERT BUSINESS HOURS FOR THE ACCOUNT
INSERT INTO public.business_hours (account_id, day_of_week, open_time, close_time, is_closed)
VALUES
  ('c1e84606-4444-4444-4444-444444444444', 1, '18:00:00', '23:00:00', false), -- Segunda
  ('c1e84606-4444-4444-4444-444444444444', 2, '18:00:00', '23:00:00', false), -- Terça
  ('c1e84606-4444-4444-4444-444444444444', 3, '18:00:00', '23:00:00', false), -- Quarta
  ('c1e84606-4444-4444-4444-444444444444', 4, '18:00:00', '23:00:00', false), -- Quinta
  ('c1e84606-4444-4444-4444-444444444444', 5, '18:00:00', '23:59:59', false), -- Sexta
  ('c1e84606-4444-4444-4444-444444444444', 6, '18:00:00', '23:59:59', false), -- Sábado
  ('c1e84606-4444-4444-4444-444444444444', 0, '18:00:00', '23:00:00', false)  -- Domingo
ON CONFLICT (account_id, day_of_week) DO UPDATE 
SET open_time = EXCLUDED.open_time, close_time = EXCLUDED.close_time, is_closed = EXCLUDED.is_closed;

-- 4. INSERT DELIVERY AREAS
INSERT INTO public.delivery_areas (id, account_id, name, fee_cents, min_order_cents, is_active)
VALUES
  ('a1111111-1111-1111-1111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'Centro', 500, 2000, true),
  ('a2222222-2222-2222-2222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'Bairro Novo', 800, 3000, true),
  ('a3333333-3333-3333-3333-333333333333', 'c1e84606-4444-4444-4444-444444444444', 'Zona Industrial', 1200, 4000, true)
ON CONFLICT (id) DO NOTHING;

-- 5. INSERT MENU CATEGORIES
INSERT INTO public.menu_categories (id, account_id, name, description, position, is_active)
VALUES
  ('c1111111-1111-1111-1111-111111111111', 'c1e84606-4444-4444-4444-444444444444', '🍕 Pizzas', 'Pizzas artesanais assadas no forno a lenha', 1, true),
  ('c2222222-2222-2222-2222-222222222222', 'c1e84606-4444-4444-4444-444444444444', '🥤 Bebidas', 'Sucos, refrigerantes e cervejas', 2, true)
ON CONFLICT (id) DO NOTHING;

-- 6. INSERT MENU ITEMS
INSERT INTO public.menu_items (id, account_id, category_id, name, description, price_cents, ingredients, is_available, position)
VALUES
  ('i1111111-1111-1111-1111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'c1111111-1111-1111-1111-111111111111', 'Margherita', 'Molho de tomate, mussarela, manjericão fresco e azeite', 3500, 'molho, mussarela, manjericão', true, 1),
  ('i2222222-2222-2222-2222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'c1111111-1111-1111-1111-111111111111', 'Calabresa', 'Molho de tomate, mussarela, calabresa fatiada e cebola', 3800, 'molho, mussarela, calabresa, cebola', true, 2),
  ('i3333333-3333-3333-3333-333333333333', 'c1e84606-4444-4444-4444-444444444444', 'c2222222-2222-2222-2222-222222222222', 'Coca-Cola Lata', 'Refrigerante 350ml', 600, '', true, 1),
  ('i4444444-4444-4444-4444-444444444444', 'c1e84606-4444-4444-4444-444444444444', 'c2222222-2222-2222-2222-222222222222', 'Guaraná Antarctica', 'Refrigerante 350ml', 550, '', true, 2)
ON CONFLICT (id) DO NOTHING;

-- 7. INSERT TEST AGENT PERSONALITY
INSERT INTO public.agent_config (id, account_id, enabled, model_id, instructions, agent_name)
VALUES (
  'a8e84606-4444-4444-4444-444444444444',
  'c1e84606-4444-4444-4444-444444444444',
  true,
  'openai/gpt-4o-mini',
  'Você é um assistente de delivery focado em registrar o pedido de forma simpática e rápida.',
  'Ana'
) ON CONFLICT (account_id) DO UPDATE 
SET agent_name = 'Ana', enabled = true;
