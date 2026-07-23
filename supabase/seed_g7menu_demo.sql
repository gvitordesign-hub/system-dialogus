-- ============================================================
-- seed_g7menu_demo.sql — G7 Menu: Seed de Exemplo
-- ============================================================

-- 1. CONTA DEMO
INSERT INTO public.accounts (id, name, slug, status)
VALUES (
  'c1e84606-4444-4444-4444-444444444444',
  'Pizzaria do Mario',
  'mario-pizza',
  'active'
) ON CONFLICT (id) DO NOTHING;

-- 2. CATEGORIAS DE CARDÁPIO
INSERT INTO public.menu_categories (id, account_id, name, description, emoji, position, is_active)
VALUES
  ('a1111111-1111-1111-1111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'Pizzas Artesanais', 'Pizzas assadas no forno a lenha com ingredientes selecionados', '🍕', 1, true),
  ('a2222222-2222-2222-2222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'Bebidas Geladas', 'Refrigerantes, sucos naturais e cervejas artesanais', '🥤', 2, true),
  ('a3333333-3333-3333-3333-333333333333', 'c1e84606-4444-4444-4444-444444444444', 'Sobremesas', 'Doces caseiros e sobremesas deliciosas', '🍰', 3, true)
ON CONFLICT (id) DO NOTHING;

-- 3. ITENS DE CARDÁPIO (8 ITENS)
INSERT INTO public.menu_items (id, account_id, category_id, name, description, price_cents, position, is_active)
VALUES
  -- Pizzas
  ('b1111111-1111-1111-1111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'a1111111-1111-1111-1111-111111111111', 'Pizza Calabresa Especial', 'Molho artesanal de tomate, muçarela, calabresa fatiada, cebola e orégano', 4500, 1, true),
  ('b2222222-2222-2222-2222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'a1111111-1111-1111-1111-111111111111', 'Pizza Margherita Tradicional', 'Molho de tomate, muçarela de búfala, manjericão fresco e azeite extravirgem', 4800, 2, true),
  ('b3333333-3333-3333-3333-333333333333', 'c1e84606-4444-4444-4444-444444444444', 'a1111111-1111-1111-1111-111111111111', 'Pizza Quatro Queijos', 'Molho de tomate, muçarela, provolone, gorgonzola e catupiry original', 5200, 3, true),
  ('b4444444-4444-4444-4444-444444444444', 'c1e84606-4444-4444-4444-444444444444', 'a1111111-1111-1111-1111-111111111111', 'Pizza Frango com Catupiry', 'Peito de frango desfiado temperado, milho verde e catupiry cremoso', 4900, 4, true),

  -- Bebidas
  ('b5555555-5555-5555-5555-555555555555', 'c1e84606-4444-4444-4444-444444444444', 'a2222222-2222-2222-2222-222222222222', 'Coca-Cola 2L Zero', 'Garrafa 2 Litros bem gelada', 1400, 1, true),
  ('b6666666-6666-6666-6666-666666666666', 'c1e84606-4444-4444-4444-444444444444', 'a2222222-2222-2222-2222-222222222222', 'Suco Natural de Laranja 500ml', 'Suco 100% natural sem adição de açúcar', 1000, 2, true),

  -- Sobremesas
  ('b7777777-7777-7777-7777-777777777777', 'c1e84606-4444-4444-4444-444444444444', 'a3333333-3333-3333-3333-333333333333', 'Pudim de Leite Condensado', 'Fatia generosa de pudim cremoso com calda de caramelo', 1500, 1, true),
  ('b8888888-8888-8888-8888-888888888888', 'c1e84606-4444-4444-4444-444444444444', 'a3333333-3333-3333-3333-333333333333', 'Petit Gâteau de Chocolate', 'Bolo quente de chocolate com recheio cremoso + bola de sorvete de creme', 2200, 2, true)
ON CONFLICT (id) DO NOTHING;

-- 4. HORÁRIO COMERCIAL (Domingo = 0: 18:00-22:00, Seg-Sáb = 1-6: 18:00-23:00)
INSERT INTO public.business_hours (account_id, day_of_week, open_time, close_time, is_open)
VALUES
  ('c1e84606-4444-4444-4444-444444444444', 0, '18:00:00', '22:00:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 1, '18:00:00', '23:00:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 2, '18:00:00', '23:00:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 3, '18:00:00', '23:00:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 4, '18:00:00', '23:00:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 5, '18:00:00', '23:00:00', true),
  ('c1e84606-4444-4444-4444-444444444444', 6, '18:00:00', '23:00:00', true)
ON CONFLICT (account_id, day_of_week) DO UPDATE SET
  open_time = EXCLUDED.open_time,
  close_time = EXCLUDED.close_time,
  is_open = EXCLUDED.is_open;

-- 5. ÁREAS DE ENTREGA (2 ÁREAS)
INSERT INTO public.delivery_areas (id, account_id, name, fee_cents, min_order_cents, estimated_minutes, is_active)
VALUES
  ('d1111111-1111-1111-1111-111111111111', 'c1e84606-4444-4444-4444-444444444444', 'Região Central', 500, 3000, 30, true),
  ('d2222222-2222-2222-2222-222222222222', 'c1e84606-4444-4444-4444-444444444444', 'Bairros Adjacentes', 800, 4000, 45, true)
ON CONFLICT (id) DO NOTHING;
