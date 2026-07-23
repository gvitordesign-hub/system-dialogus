# PROMPTS PARA ANTIGRAVITY IDE — DELIVERY PLATFORM

Use a skill `delivery-platform` (SKILL.md) como contexto antes de executar qualquer prompt.

---

## 🅰️ PROMPT 1 — Arquiteto (Planejar Tudo)

**Skill:** `senior-solution-architect` do claude-superskills

```
Use a skill senior-solution-architect do claude-superskills.

Leia o arquivo SKILL.md da skill "delivery-platform" para contexto completo do projeto.

Projete a arquitetura completa de um SaaS multi-tenant focado em delivery chamado "DELIVERY".

O código base é um fork do WACRM (Next.js 16 + React 19 + Supabase + WhatsApp Cloud API + OpenRouter).

O QUE JÁ EXISTE E VAI SER APROVEITADO:
- WhatsApp Meta Cloud API (webhook, send, receive, media, templates, registration) — 100% funcional
- Multi-tenant: toda tabela tem account_id, RLS com is_account_member(), migration 017
- SUPER ADMIN: is_super_admin, middleware /admin, POST /api/admin/accounts
- AI Agent: OpenRouter, auto-reply, handoff ([[HANDOFF]] sentinel), knowledge base RAG, playground
- Handoff: buildHandoffSummary(), handoff_agent_id, ai_autoreply_disabled (flag por conversa)
- CRM: Inbox, Contacts, Tags, Pipelines/Deals, Broadcasts, Automations/Flows
- Settings: rail com seções, fácil adicionar novas
- Tema: data-mode × data-theme, 5 cores
- i18n pt-BR

O QUE PRECISA SER CRIADO (fork para delivery):

1. MIGRATION 001_DELIVERY:
   - menu_categories, menu_items, orders, order_items, delivery_areas, business_hours, order_events
   - Adicionar agent_name na agent_config (permite cliente nomear o agente)
   - Adicionar campos de delivery na accounts (business_name, business_phone, business_address, delivery_instructions)

2. CONFIGURAÇÕES DO CLIENTE (painel do estabelecimento):
   - Cardápio: CRUD de categorias + itens com preços
   - Horário de funcionamento: por dia da semana
   - Áreas de entrega: bairros com taxas e valor mínimo
   - Nome do agente: campo de texto livre
   - Configurações da loja: nome, endereço, telefone, taxa padrão

3. AGENTE IA (nome configurável):
   - System prompt DINÂMICO que carrega cardápio real, horários reais, áreas reais
   - Nome do agente no prompt: "Você é a [nome], atendente virtual de delivery do [estabelecimento]"
   - Fluxo: nome → cardápio → pedido → valor + taxa → endereço → confirmar → [[CREATE_ORDER]]
   - Handoff: se cliente pedir humano, estiver irritado, ou pedir algo fora do cardápio → [[HANDOFF]]
   - Notifica humano quando handoff ocorre (já existe no código)
   - Memória do cliente: reconhece pelo número, oferece repetir pedido anterior

4. SISTEMA DE PEDIDOS:
   - Kanban com 5 colunas: 🆕 Novo | ✅ Confirmado | 🔪 Preparando | 🚗 Saiu | 🏠 Entregue
   - Drag & drop entre colunas (usar @dnd-kit existente)
   - Notificação em tempo real via Supabase Realtime
   - Modal de detalhes com itens, histórico, ações

5. SUPER ADMIN aprimorado:
   - Provisionar cliente com dados de delivery
   - Métricas por cliente (pedidos hoje, faturamento, agentes)
   - Testar agente antes de liberar

6. DEPLOY: Docker Compose + Caddy + Postgres na Hostinger VPS

Gere:
- C4 Context + Container diagrams
- Modelo de dados completo com relacionamentos
- Plano de implementação em 6 fases (tarefas de 5-15 min)
- ADR para: nome configurável do agente, delivery areas, handoff, cardápio como conhecimento
```

---

## 🅱️ PROMPT 2 — Migration + Setup

**Skill:** `executing-plans` do claude-superskills

```
Use a skill executing-plans do claude-superskills.

Leia a SKILL.md da skill "delivery-platform" para contexto completo.

Execute a FASE 1: Migration do banco de dados para delivery.

O repositório está em /caminho/do/projeto (fork do WACRM).

TAREFA 1.1: CRIAR MIGRATION 001_DELIVERY

Arquivo: supabase/migrations/001_delivery_schema.sql

Crie o arquivo SQL completo com:

1. Tabela menu_categories
2. Tabela menu_items (com constraint CHECK price_cents >= 0)
3. Tabela orders (com status ENUM: new, confirmed, preparing, out_for_delivery, delivered, cancelled)
4. Tabela order_items
5. Tabela delivery_areas (com fee_cents, min_order_cents)
6. Tabela business_hours (com UNIQUE account_id + day_of_week)
7. Tabela order_events

TODAS com RLS habilitado:
- SELECT: member (viewer+)
- INSERT/UPDATE/DELETE: admin+
- SUPER ADMIN bypass

CRIE ÍNDICES:
- idx_orders_account_status ON orders(account_id, status)
- idx_orders_contact ON orders(contact_id)
- idx_menu_items_account ON menu_items(account_id, category_id)
- idx_order_events_order ON order_events(order_id)

ADICIONAR NA TABELA agent_config:
ALTER TABLE agent_config
  ADD COLUMN IF NOT EXISTS agent_name TEXT NOT NULL DEFAULT 'Ana';

ADICIONAR NA TABELA accounts:
ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS business_name TEXT,
  ADD COLUMN IF NOT EXISTS business_phone TEXT,
  ADD COLUMN IF NOT EXISTS business_address TEXT,
  ADD COLUMN IF NOT EXISTS delivery_instructions TEXT,
  ADD COLUMN IF NOT EXISTS default_delivery_fee_cents INTEGER NOT NULL DEFAULT 0;

TAREFA 1.2: FUNÇÕES RPC

Crie funções SQL:
- create_order(p_account_id, p_contact_id, p_conversation_id, p_items JSONB, p_delivery_address TEXT, p_delivery_neighborhood TEXT, p_delivery_fee_cents INT, p_total_cents INT, p_notes TEXT DEFAULT '') RETURNS orders
- get_today_orders(p_account_id) RETURNS JSON
- get_dashboard_metrics(p_account_id) RETURNS JSON
- get_customer_order_history(p_account_id, p_contact_id) RETURNS JSON

TAREFA 1.3: ATUALIZAR TYPES

Arquivo: src/types/index.ts

Adicione as interfaces:
- MenuCategory, MenuItem, Order, OrderItem, DeliveryArea, BusinessHours, OrderEvent, OrderStatus
- Atualize AgentConfig com agent_name?: string

TAREFA 1.4: SEED DE TESTE

Crie um script SQL que insere dados de exemplo para testes.

Após cada tarefa, mostre o resultado e peça feedback.
```

---

## 🅲️ PROMPT 3 — Cardápio + Configurações + Nome do Agente

**Skill:** `executing-plans` + `frontend-design`

```
Use a skill executing-plans do claude-superskills e a frontend-design SKILL.md de https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md

Leia a SKILL.md da skill "delivery-platform" para contexto completo.

Execute a FASE 2: Painel de Configurações de Delivery.

Use o design system existente (violeta #6c5ce7, shadcn/ui, cards suaves).

TAREFA 2.1: API DO CARDÁPIO

Arquivo: src/app/api/delivery/menu/route.ts

GET /api/delivery/menu:
- Retorna { categories: [{ id, name, items: [...] }] }

POST /api/delivery/menu:
- Admin+ apenas
- Aceita: { action, data }
- Actions: 'add_category', 'update_category', 'delete_category', 'add_item', 'update_item', 'delete_item', 'toggle_availability'

DELETE /api/delivery/menu:
- Admin+ apenas
- Aceita: { type: 'category'|'item', id }

TAREFA 2.2: PÁGINA DE CONFIGURAÇÃO DO CARDÁPIO

Arquivo: src/app/(dashboard)/settings/menu/page.tsx
Arquivo: src/components/settings/menu-manager.tsx

Crie "MenuManager" — Client Component completo com:
- Categorias (grid horizontal, add/edit/delete)
- Itens por categoria (cards com nome, preço, ingredientes, toggle disponível)
- Modal de edição de item
- Aba de itens indisponíveis

TAREFA 2.3: API DE CONFIGURAÇÕES DE DELIVERY

Arquivo: src/app/api/delivery/settings/route.ts

GET /api/delivery/settings:
- Retorna: { delivery_areas, business_hours, account, agent_config }

POST /api/delivery/settings:
- Admin+ apenas
- Actions: 'add_area', 'update_area', 'delete_area', 'update_hours', 'update_account', 'update_agent_name'

TAREFA 2.4: PÁGINA DE CONFIGURAÇÕES DE DELIVERY

Arquivo: src/app/(dashboard)/settings/delivery/page.tsx
Arquivo: src/components/settings/delivery-settings.tsx

Crie "DeliverySettings" com abas:

ABA 1: "🤖 Agente"
- Nome do atendente (input, placeholder "Ana")
- Preview: "Olá! Eu sou a [Nome], atendente virtual da [Empresa]"
- Modelo de IA (select)
- Toggle agente ativo
- Status WhatsApp

ABA 2: "📍 Áreas de Entrega"
- Lista de bairros com taxa R$ e valor mínimo R$
- Add/edit/delete

ABA 3: "🕐 Horário de Funcionamento"
- Tabela 7 dias com toggle fechado, hora abertura, hora fechamento

ABA 4: "🏪 Dados da Loja"
- Nome, endereço, telefone, instruções, taxa padrão

TAREFA 2.5: ATUALIZAR SETTINGS SECTIONS

Arquivo: src/components/settings/settings-sections.ts

Adicione 'menu' e 'delivery' nas seções.

Após cada tarefa, mostre o resultado e peça feedback.
```

---

## 🅳️ PROMPT 4 — Sistema de Pedidos + Kanban + Notificações

**Skill:** `executing-plans` + `frontend-design`

```
Use a skill executing-plans do claude-superskills e a frontend-design SKILL.md de https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md

Leia a SKILL.md da skill "delivery-platform" para contexto completo.

Execute a FASE 3: Sistema de Pedidos com Kanban e notificações em tempo real.

Use o design system existente (violeta #6c5ce7, shadcn/ui).

TAREFA 3.1: API DE PEDIDOS

Arquivo: src/app/api/delivery/orders/route.ts

GET /api/delivery/orders?status=all&date=today:
- Retorna pedidos com itens, contato, conversa

Arquivo: src/app/api/delivery/orders/[id]/route.ts

GET /api/delivery/orders/[id]:
- Retorna pedido completo com itens, contato, eventos

PATCH /api/delivery/orders/[id]:
- Admin+ apenas
- Aceita: { status, notes, delivery_address }
- Valida transição (new→confirmed→preparing→out_for_delivery→delivered)
- Qualquer status → cancelled
- Cria order_events automaticamente
- Se confirmed: envia WhatsApp para cliente "Seu pedido foi confirmado!"

TAREFA 3.2: PÁGINA DE PEDIDOS (KANBAN)

Arquivo: src/app/(dashboard)/orders/page.tsx
Arquivo: src/components/orders/order-kanban.tsx
Arquivo: src/components/orders/order-card.tsx
Arquivo: src/components/orders/order-detail.tsx
Arquivo: src/components/orders/order-list-view.tsx

LAYOUT:
- Header: "📋 Pedidos" com badge de novos (tempo real)
- Toggle: Kanban | Lista
- Filtro: Hoje / Últimas 24h

VISÃO KANBAN:
- 5 colunas: 🆕 Novo | ✅ Confirmado | 🔪 Preparando | 🚗 Saiu | 🏠 Entregue
- Drag & drop entre colunas (@dnd-kit)
- Cards com: nome cliente, itens, valor, endereço, tempo

MODAL DE DETALHES:
- Abas: Detalhes | Itens | Histórico
- Ações: botões de próximo status, cancelar
- Botão "Conversar com Cliente" → inbox

VISÃO LISTA:
- Tabela com filtros

TAREFA 3.3: NOTIFICAÇÃO EM TEMPO REAL

Crie componente OrderNotifications que:
- Subscribe no INSERT da tabela orders (Supabase Realtime)
- Toast: "🆕 Novo pedido de [Nome] — R$ XX,XX"
- Toca som de notificação
- Adicione no layout do dashboard

TAREFA 3.4: ATUALIZAR DASHBOARD

Arquivo: src/app/(dashboard)/dashboard/page.tsx

Adicione widgets:
- Pedidos Hoje, Faturamento Hoje, Últimos Pedidos, Pendentes

TAREFA 3.5: SIDEBAR

Adicione "📋 Pedidos" → /orders no menu.

Após cada tarefa, mostre o resultado e peça feedback.
```

---

## 🅴️ PROMPT 5 — Agente IA Delivery (nome configurável + handoff + cardápio)

**Skill:** `executing-plans` do claude-superskills

```
Use a skill executing-plans do claude-superskills.

Leia a SKILL.md da skill "delivery-platform" para contexto completo.

Execute a FASE 4: Agente IA especializado em delivery com nome configurável.

O sistema já tem: auto-reply via OpenRouter, handoff com [[HANDOFF]], knowledge base RAG, toggle pause.

TAREFA 4.1: CRIAR DELIVERY PROMPT BUILDER

Arquivo: src/lib/ai/delivery-prompt.ts

Crie função buildDeliverySystemPrompt(accountId, contactId?) que:

1. Busca agent_config (agent_name, instructions)
2. Busca accounts (business_name, delivery_instructions, default_delivery_fee_cents)
3. Busca business_hours
4. Busca delivery_areas (is_active)
5. Busca menu_categories + menu_items (is_available)
6. Se contactId fornecido, busca último pedido do cliente
7. Monta prompt completo com formato:

```
Você é [agentName], atendente virtual de delivery do [businessName].

## PERSONALIDADE
- Simpática, educada e profissional
- Responde no mesmo idioma do cliente
- Usa emojis moderadamente 😊
- Respostas curtas e diretas

## FLUXO DE ATENDIMENTO (OBRIGATÓRIO)
1. Cumprimentar e perguntar nome
2. Se cliente recorrente: "Olá [Nome], que bom ver você de novo! Quer pedir o de sempre?"
3. Enviar cardápio
4. Anotar itens e quantidades
5. Confirmar pedido
6. Calcular total + taxa de entrega
7. Perguntar endereço
8. Resumo final
9. [[CREATE_ORDER]]
10. Avisar cliente

## CARDÁPIO ATUAL
[menu formatado]

## HORÁRIO DE FUNCIONAMENTO
[hours formatado]

## ÁREAS DE ENTREGA
[areas formatado]

## INSTRUÇÕES
[delivery_instructions + extra instructions]

## REGRAS
- NUNCA invente preços ou itens
- Se cliente pedir algo fora do cardápio → avise que não tem
- Se cliente estiver irritado ou pedir humano → [[HANDOFF]]
- Fora do horário → avise e peça para voltar outro dia
- Cliente recorrente → ofereça repetir último pedido

## COMANDOS
- [[CREATE_ORDER]] — Cria pedido
- [[HANDOFF]] — Transfere para humano
```

TAREFA 4.2: MODIFICAR AUTO-REPLY

Arquivo: src/lib/ai/auto-reply.ts

Modifique dispatchInboundToAiReply:
1. Após carregar config, verifique se conta tem delivery config
2. Se for delivery, use buildDeliverySystemPrompt() em vez do genérico
3. Mantenha restante do fluxo (knowledge, generate, handoff, claim, send)

TAREFA 4.3: COMANDO CREATE_ORDER

Arquivo: src/lib/ai/order-commands.ts

Crie processOrderCommand() que:
1. Detecta [[CREATE_ORDER]] na resposta
2. Extrai dados da conversa
3. Cria order + order_items + order_events via RPC
4. Retorna { created, orderId }

TAREFA 4.4: INTEGRAR CREATE_ORDER

No dispatchInboundToAiReply, após engineSendText, chame processOrderCommand().

TAREFA 4.5: ADAPTAR PLAYGROUND

Arquivo: src/components/agents/ai-playground.tsx

Modifique para mostrar nome do agente e prompt de delivery.

Após cada tarefa, mostre o resultado e peça feedback.
```

---

## 🅵️ PROMPT 6 — Super Admin + Deploy

**Skill:** `executing-plans` do claude-superskills

```
Use a skill executing-plans do claude-superskills.

Leia a SKILL.md da skill "delivery-platform" para contexto completo.

Execute a FASE 5: Super Admin aprimorado + Deploy.

TAREFA 5.1: PROVISIONAMENTO COM DADOS DE DELIVERY

Arquivo: src/app/api/admin/accounts/route.ts

No POST, após criar account + user + profile, adicione:
1. Criar agent_config com agent_name='Ana', enabled=false
2. Criar business_hours padrão (seg-sex 18-23, sáb 18-00, dom 18-22)
3. Criar 1 delivery_area padrão
4. Criar account_branding

TAREFA 5.2: SUPER ADMIN — MÉTRICAS DE DELIVERY

Arquivo: src/app/admin/accounts/[id]/page.tsx

Adicione:
- Pedidos Hoje, Faturamento Hoje, Pedidos no Mês
- Status do agente (nome + ativo/inativo)
- Status WhatsApp
- Link "Testar Agente"

TAREFA 5.3: TESTAR AGENTE

Arquivo: src/app/admin/accounts/[id]/test-agent/page.tsx

Página que:
- Mostra prompt completo do agente
- Campo para simular mensagem
- Botão "Enviar" → chama IA
- Botão "Aprovar" / "Reprovar"

TAREFA 5.4: DOCKER-COMPOSE PRODUÇÃO

Arquivo: docker-compose.yml

Com Postgres 16 + App + Caddy + healthchecks + redes.

TAREFA 5.5: CADDYFILE

Com wildcard SSL Cloudflare + headers de segurança.

TAREFA 5.6: .env.example ATUALIZADO

TAREFA 5.7: DNS CLOUDFLARE (instruções)

Após cada tarefa, mostre o resultado e peça feedback.
```

---

## 🅶️ PROMPT 7 — Bônus: Customer Memory + Relatórios

**Skill:** `executing-plans` + `frontend-design`

```
Use a skill executing-plans do claude-superskills e a frontend-design SKILL.md de https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md

Leia a SKILL.md da skill "delivery-platform" para contexto completo.

Execute a FASE 6 (Bônus): Memória do cliente + relatórios.

TAREFA 6.1: HISTÓRICO DO CLIENTE

Na página de contatos, adicione seção "Histórico de Pedidos":
- Timeline de pedidos anteriores
- Total gasto
- Último pedido

TAREFA 6.2: REPETIR PEDIDO (VIA IA)

No buildDeliverySystemPrompt, quando contactId for fornecido, buscar último pedido e incluir no prompt:
"Último pedido: [itens] — Ofereça repetir."

TAREFA 6.3: RELATÓRIOS

Arquivo: src/app/(dashboard)/reports/page.tsx

Página com:
- Gráfico: Pedidos por Dia (barras)
- Gráfico: Faturamento por Dia (linha)
- Ranking: Produtos Mais Vendidos
- Tabela: Ticket Médio, Taxa Média, Horário de Pico

TAREFA 6.4: WHATSAPP INTERACTIVE MESSAGES

Use interactive messages (lista) para enviar cardápio:
- Categorias como botões de lista
- Cliente toca → vê itens da categoria

Após cada tarefa, mostre o resultado e peça feedback.
```