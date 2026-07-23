---
name: delivery-platform
description: >-
  Briefing completo da plataforma DELIVERY — SaaS multi-tenant de atendimento WhatsApp para delivery.
  Stack: Next.js 16 + React 19 + TypeScript 6 + Supabase + Docker + OpenRouter.
  Baseado no fork do WACRM (Dialogu CRM).
---

# DELIVERY — Plataforma de Atendimento para Delivery

## 📋 Visão Geral

SaaS multi-tenant onde **estabelecimentos de delivery** (pizzarias, restaurantes, lanchonetes) usam um **agente IA** no WhatsApp para atender clientes, coletar pedidos e gerenciar entregas, tudo em um painel web.

**Stack:** Next.js 16 + React 19 + TypeScript 6 + Supabase (Auth + DB + RLS + Realtime) + Docker + OpenRouter + WhatsApp Cloud API

**Público-alvo:** PMEs brasileiras de delivery (pizzarias, restaurantes, hamburguerias)

---

## 🏗️ Arquitetura

### Atores

| Ator | Papel |
|------|-------|
| **Super Admin (Gonçalo)** | Provisiona clientes, configura chaves, testa agentes, vê métricas globais |
| **Cliente (Estabelecimento)** | Usa o painel, gerencia cardápio, vê pedidos, pausa/retoma agente |
| **Cliente Final (Paulo)** | Pede delivery via WhatsApp, interage com a IA |
| **Agente IA (Ana)** | Atende no WhatsApp, coleta pedidos, cria cards no kanban |

### Fluxo de Pedido

```
1. Cliente final envia msg no WhatsApp do estabelecimento
2. Agente IA (nome configurável) atende:
   a. Cumprimenta e pergunta nome
   b. Envia cardápio (categorias + itens)
   c. Anota itens e quantidades escolhidos
   d. Calcula total + taxa de entrega (consulta delivery_areas)
   e. Pergunta endereço de entrega
   f. Confirma resumo do pedido
   g. Cria pedido no sistema (comando [[CREATE_ORDER]])
   h. Avisa cliente que pedido foi registrado
3. Pedido aparece no Kanban do estabelecimento como "Novo"
4. Estabelecimento confirma → agente avisa cliente
5. Pedido avança no Kanban: Confirmado → Preparando → Saiu → Entregue
```

### Handoff (IA → Humano)

- Se cliente pedir para falar com humano, estiver irritado ou pedir algo fora do comum
- IA usa comando `[[HANDOFF]]`
- Sistema pausa auto-reply na conversa (`ai_autoreply_disabled = true`)
- Atribui conversa para humano configurado (`handoff_agent_id`)
- Deixa resumo: "🤖 AI agent handed off after N replies. Last message: ..."
- Humano assume no inbox

---

## 🗄️ Modelo de Dados

### Tabelas do WACRM (reaproveitadas)

| Tabela | Uso |
|--------|-----|
| `accounts` | Multi-tenancy, agora com business_name, business_phone, slug, plan_id |
| `profiles` | Usuários de cada conta (owner, admin, agent, viewer) |
| `contacts` | Clientes finais (nome, telefone, endereços salvos) |
| `conversations` | Threads WhatsApp entre cliente e estabelecimento |
| `messages` | Mensagens da conversa (texto, mídia, interativas) |
| `whatsapp_config` | Conexão WhatsApp Cloud API (token, phone_number_id, status) |
| `agent_config` | Config do agente IA (modelo, chave, instruções, agent_name) |
| `agent_knowledge` | Base de conhecimento RAG (cardápio, regras, políticas) |
| `ai_configs` | Config OpenRouter (provider, model, system_prompt, auto_reply) |
| `ai_usage_log` | Log de tokens gastos |
| `pipelines` / `pipeline_stages` | Kanban de vendas (reaproveitado ou substituído por orders) |
| `deals` | Negócios (reaproveitado ou substituído por orders) |
| `automations` / `automation_steps` | Automações no-code |
| `flows` | Fluxos visuais (n8n-like) |
| `account_branding` | White-label (nome, cor, logo) |
| `plans` | Planos de assinatura (Starter/Pro/Enterprise) |

### Tabelas Novas (delivery)

```sql
-- CATEGORIAS DO CARDÁPIO
menu_categories (
  id UUID PK,
  account_id UUID FK→accounts,
  name TEXT, description TEXT,
  position INT, is_active BOOLEAN,
  created_at, updated_at
)

-- ITENS DO CARDÁPIO
menu_items (
  id UUID PK,
  account_id UUID FK→accounts,
  category_id UUID FK→menu_categories,
  name TEXT, description TEXT,
  price_cents INT, ingredients TEXT,
  image_url TEXT, is_available BOOLEAN,
  position INT, created_at, updated_at
)

-- PEDIDOS
orders (
  id UUID PK,
  account_id UUID FK→accounts,
  contact_id UUID FK→contacts,
  conversation_id UUID FK→conversations,
  status ENUM('new','confirmed','preparing','out_for_delivery','delivered','cancelled'),
  total_cents INT, delivery_fee_cents INT,
  delivery_address TEXT, delivery_neighborhood TEXT,
  payment_method TEXT, notes TEXT,
  created_at, updated_at
)

-- ITENS DO PEDIDO
order_items (
  id UUID PK,
  order_id UUID FK→orders,
  menu_item_id UUID FK→menu_items,
  item_name TEXT, quantity INT,
  unit_price_cents INT, total_cents INT, notes TEXT
)

-- ÁREAS DE ENTREGA
delivery_areas (
  id UUID PK,
  account_id UUID FK→accounts,
  name TEXT, fee_cents INT,
  min_order_cents INT, is_active BOOLEAN,
  created_at
)

-- HORÁRIO DE FUNCIONAMENTO
business_hours (
  id UUID PK,
  account_id UUID FK→accounts,
  day_of_week INT CHECK(0-6), open_time TIME,
  close_time TIME, is_closed BOOLEAN,
  UNIQUE(account_id, day_of_week)
)

-- EVENTOS DO PEDIDO (log)
order_events (
  id UUID PK,
  order_id UUID FK→orders,
  event_type TEXT, description TEXT,
  metadata JSONB, created_at
)
```

### RLS Policies

Todas as tabelas seguem o mesmo padrão:
- **SELECT:** member (viewer+) — `is_account_member(account_id, 'viewer')`
- **INSERT/UPDATE/DELETE:** admin+ — `is_account_member(account_id, 'admin')`
- **SUPER ADMIN:** bypass via `is_super_admin()`

---

## 📱 Frontend — Páginas

### SUPER ADMIN (/admin)

| Rota | Funcionalidade |
|------|---------------|
| `/admin` | Dashboard global: contas ativas, faturamento, métricas |
| `/admin/accounts` | Lista de clientes (nome, slug, plano, status) |
| `/admin/accounts/[id]` | Detalhe: pedidos hoje, faturamento, agente, WhatsApp |
| `/admin/accounts/[id]/test-agent` | Testar agente IA antes de liberar |

### PAINEL DO CLIENTE (/dashboard)

| Rota | Funcionalidade |
|------|---------------|
| `/dashboard` | Overview: pedidos hoje, faturamento, últimos pedidos |
| `/orders` | Kanban de pedidos (5 colunas, drag & drop) |
| `/inbox` | Chat com clientes (já existe) |
| `/contacts` | Contatos com histórico de pedidos |
| `/agents` | Playground + setup do agente IA |
| `/settings` | Configurações com novas seções |

### Settings — Novas Seções

| Seção | Funcionalidade |
|-------|---------------|
| **Cardápio** (`/settings/menu`) | CRUD categorias + itens, preços, disponibilidade |
| **Delivery** (`/settings/delivery`) | Nome do agente, áreas de entrega, horários, dados da loja |
| (existentes) | WhatsApp, AI Agent, Templates, Members, etc. |

---

## 🤖 Agente IA — Delivery Prompt Builder

O coração do sistema é o **prompt dinâmico** que a IA recebe a cada interação. Em vez de um prompt fixo, ele é montado em tempo real com os dados do estabelecimento:

```
Você é [NOME_AGENTE], atendente virtual de delivery do [ESTABELECIMENTO].

## PERSONALIDADE
- Simpática, educada, profissional
- Responde no mesmo idioma do cliente
- Usa emojis moderadamente
- Respostas curtas e diretas (WhatsApp)

## FLUXO OBRIGATÓRIO
1. Cumprimentar e perguntar nome
2. Enviar cardápio (categorias + itens reais)
3. Anotar itens e quantidades
4. Confirmar pedido com cliente
5. Calcular total + taxa de entrega (das áreas cadastradas)
6. Perguntar endereço
7. Resumo final
8. [[CREATE_ORDER]] → cria pedido no sistema
9. Avisar cliente

## CARDÁPIO ATUAL (carregado do banco)
[CATEGORIAS + ITENS COM PREÇOS]

## HORÁRIO DE FUNCIONAMENTO (carregado do banco)
[DIAS + HORÁRIOS]

## ÁREAS DE ENTREGA (carregado do banco)
[BAIRROS + TAXAS]

## INSTRUÇÕES ADICIONAIS
[configuradas pelo cliente]

## COMANDOS
- [[CREATE_ORDER]] — Cria pedido (só quando tudo confirmado)
- [[HANDOFF]] — Transfere para humano (cliente pediu, irritado, fora do comum)
```

---

## 🔄 Handoff IA → Humano

**Trigger:** IA usa `[[HANDOFF]]` no fim da resposta

**O que acontece:**
1. `generateReply()` detecta sentinel no texto
2. `buildHandoffSummary()` monta resumo: "🤖 AI agent handed off after N replies. Last: ..."
3. `conversations.ai_autoreply_disabled = true` (pausa bot nesta thread)
4. `conversations.assigned_agent_id = config.handoff_agent_id` (atribui para humano)
5. `conversations.ai_handoff_summary = resumo` (deixa contexto)
6. Notificação dispara para o agente humano
7. Humano assume no inbox

**Já implementado no código:** `src/lib/ai/auto-reply.ts` + `src/lib/ai/handoff.ts` + `src/lib/ai/defaults.ts`

---

## 🚀 Deploy

**Infra:** VPS Hostinger (Ubuntu 22.04+)
**Docker Compose:** Postgres 16 + Next.js App + Caddy (wildcard SSL)
**Domínio:** delivery.app + *.delivery.app (wildcard CNAME)
**SSL:** Cloudflare DNS Challenge (Caddy + CF_API_TOKEN)
**Banco:** Supabase (external) ou Postgres local no Docker

---

## 📁 Estrutura do Projeto (relevante)

```
src/
├── app/
│   ├── (dashboard)/
│   │   ├── dashboard/       → Overview com métricas de delivery
│   │   ├── orders/          → Kanban de pedidos (NOVO)
│   │   ├── inbox/           → Chat com clientes (existente)
│   │   ├── contacts/        → Contatos + histórico (modificado)
│   │   ├── agents/          → Playground IA (existente)
│   │   ├── settings/        → Configurações
│   │   │   ├── menu/        → Cardápio (NOVO)
│   │   │   ├── delivery/    → Delivery settings (NOVO)
│   │   │   └── ...          → existentes
│   ├── admin/               → SUPER ADMIN (existente + modificado)
│   │   ├── accounts/
│   │   │   └── [id]/
│   │   │       └── test-agent/  → Testar agente (NOVO)
│   ├── api/
│   │   ├── delivery/        → APIs de delivery (NOVO)
│   │   │   ├── menu/        → CRUD cardápio
│   │   │   ├── orders/      → CRUD pedidos
│   │   │   └── settings/    → Config delivery
│   │   ├── whatsapp/        → Webhook Meta (existente)
│   │   └── agent/           → Config agente (existente + modificado)
├── components/
│   ├── orders/              → Kanban, cards, detalhes (NOVO)
│   ├── settings/
│   │   ├── menu-manager.tsx → Gerenciador de cardápio (NOVO)
│   │   └── delivery-settings.tsx → Config delivery (NOVO)
│   └── ...                  → existentes
├── lib/
│   ├── ai/
│   │   ├── delivery-prompt.ts → Builder do prompt dinâmico (NOVO)
│   │   ├── order-commands.ts  → Comando CREATE_ORDER (NOVO)
│   │   ├── auto-reply.ts      → Modificado para delivery
│   │   ├── handoff.ts         → Existente
│   │   └── ...                → existentes
│   └── ...                   → existentes
supabase/
└── migrations/
    └── 001_delivery_schema.sql  → Migration NOVA
```

---

## 🧩 Funcionalidades por Fase

### FASE 1 — Fundação (Migration)
- Tabelas: menu_categories, menu_items, orders, order_items, delivery_areas, business_hours, order_events
- Campo agent_name na agent_config
- Campos de delivery na accounts
- RLS, índices, RPCs (create_order, get_today_orders, get_dashboard_metrics)
- Seed de teste

### FASE 2 — Configurações do Cliente
- CRUD de cardápio (categorias + itens)
- Config de delivery (horários, áreas, taxas)
- Nome do agente configurável
- Settings sections: menu, delivery

### FASE 3 — Sistema de Pedidos
- API de pedidos (CRUD, transição de status)
- Kanban com drag & drop (5 colunas)
- Notificação Realtime (novo pedido → toast + som)
- Modal de detalhes (itens, histórico, ações)
- Dashboard com métricas de delivery

### FASE 4 — Agente IA
- Delivery prompt builder (cardápio real, horários reais, áreas reais)
- Comando [[CREATE_ORDER]] no auto-reply
- Handoff [[HANDOFF]] com notificação ao humano
- Playground adaptado para delivery

### FASE 5 — Super Admin + Deploy
- Provisionamento com dados de delivery
- Métricas de delivery no super admin
- Testar agente antes de liberar
- Docker Compose + Caddy + Postgres
- DNS Cloudflare

### FASE 6 — Bônus
- Histórico de pedidos do cliente
- Repetir pedido (via IA)
- Relatórios (gráficos)
- Interactive messages WhatsApp

---

## ⚡ Stack Definitiva

| Tecnologia | Versão | Uso |
|-----------|--------|-----|
| Next.js | 16 | Framework React |
| React | 19 | UI |
| TypeScript | 6 | Tipagem |
| Supabase | 2.x | Auth + DB + RLS + Realtime |
| Supabase SSR | 0.12 | Server-side auth |
| @dnd-kit | 6.x | Drag & drop Kanban |
| @xyflow/react | 12.x | Flow builder |
| shadcn/ui | - | Componentes base |
| class-variance-authority | 0.7 | Variants CSS |
| Tailwind CSS | 4 | Estilização |
| OpenRouter | - | API de IA (modelos) |
| WhatsApp Cloud API | - | Mensageria |
| Docker | - | Containerização |
| Caddy | 2 | Reverse proxy + SSL |
| Postgres | 16 | Banco de dados |
| Hostinger VPS | - | Infraestrutura |
| Cloudflare | - | DNS + SSL |

---

## 💰 Monetização

| Plano | Preço | Features |
|-------|-------|----------|
| Starter | R$49/mês | 1 agente IA, 500 contatos, 5000 msgs/mês |
| Pro | R$149/mês | IA completo, 5000 contatos, 50000 msgs, relatórios |
| Enterprise | R$299/mês | Ilimitado, API, MCP, white-label |

---

## 📌 Observações Importantes

- **i18n:** Todo o sistema em português do Brasil (next-intl)
- **Tema:** 5 cores (violet, emerald, cobalt, amber, rose) + dark/light mode
- **Nome do projeto:** "DELIVERY" (nome provisório, pode ser alterado)
- **Domínio:** A definir (delivery.app, pedido.app, etc.)
- **O código base WACRM já tem:** WhatsApp Meta API completo, multi-tenant, super admin, AI agent, handoff, kanban, inbox, automations, flows