Briefing: Migração G7 Menu — Baileys → Meta WhatsApp Cloud API
Contexto
O G7 Menu (g7menu.com.br) é um SaaS multi-tenant de delivery com IA via WhatsApp. Atualmente usa Baileys (WhatsApp Web não-oficial) para conectar os números dos clientes.

Problema: Baileys causa bloqueios de números, perda de sessão, instabilidade. A Meta está endurecendo o bloqueio de clientes WhatsApp Web não-oficiais.

Solução: Migrar para a Meta WhatsApp Cloud API (Graph API v21.0) — oficial, token permanente, sem QR code, sem socket.

Stack Atual (G7 Menu)
Next.js 16 App Router + TypeScript + React 19
Supabase Cloud (PostgreSQL + RLS + Realtime)
Tailwind CSS 4 (vanilla, temas OKLCH)
OpenRouter (deepseek/deepseek-v4 para respostas IA)
Baileys (socket WhatsApp Web + QR code + auth_info.json)
Multi-tenant: cada cliente (account) tem seu próprio número de WhatsApp
Agente IA: "Ana" — atendente de delivery com prompt dinâmico
Schema: menu_categories, menu_items, orders, order_items, delivery_areas, business_hours, order_events
Deploy: Hostinger VPS com Docker Compose + Caddy

Arquitetura Alvo
Substituir Baileys por Meta WhatsApp Cloud API


Antes:
Cliente → WhatsApp → [Socket Baileys] → dispatchInboundToAiReply → LLM → socket.sendMessage()


Depois:
Cliente → WhatsApp → [Webhook Meta] → verify HMAC → dedup → dispatchInboundToAiReply → LLM → Graph API POST


Multi-tenant com Múltiplos Números


Cada account do G7 Menu pode ter seu próprio número de WhatsApp. A Meta Cloud API suporta múltiplos números por System User.

Fluxo multi-tenant:
SUPER ADMIN configura no dashboard: phone_number_id + access_token + app_secret por account (1/8)
Todas as accounts compartilham o mesmo webhook (/api/webhook)
Quando chega um payload, o campo value.metadata.phone_number_id identifica qual account
O handler busca a account correspondente no banco e usa suas credenciais

Configuração por Account (SUPER ADMIN)


Cada account precisa armazenar no Supabase:
whatsapp_phone_number_id TEXT
whatsapp_waba_id TEXT
whatsapp_access_token TEXT (System User Token)
whatsapp_app_secret TEXT
whatsapp_display_phone_number TEXT (para exibir no dashboard)
whatsapp_verified_name TEXT
whatsapp_quality_rating TEXT
whatsapp_configured BOOLEAN DEFAULT false

Endpoints a criar/manter


| Endpoint | Método | Função |
|---|---|---|
| /api/webhook | GET | Verificação do webhook pela Meta |
| /api/webhook | POST | Receber mensagens (com HMAC + dedup) |
| /api/meta/status | GET | Testar conexão de uma account |
| /api/admin/accounts/[id]/whatsapp | PUT | SUPER ADMIN configura o WhatsApp da account |

Módulos a criar


src/lib/meta/
├── client.ts          → sendTextMessage(), getPhoneNumberInfo(), getAccountMetaClient()
├── verify.ts          → verifySignature() HMAC-SHA256
├── handler.ts         → processWebhookPayload(), handleIncomingMessage()
└── multi-tenant.ts    → getAccountByPhoneNumberId(), getCredentialsForAccount()


Schema do Banco (novas colunas na tabela accounts)


ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS whatsapp_phone_number_id TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_waba_id TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_access_token TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_app_secret TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_display_phone_number TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_verified_name TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_quality_rating TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_configured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_webhook_verify_token TEXT;

 (2/8)
Remoções

Remover @whiskeysockets/baileys das dependências
Remover todo código de socket/reconexão
Remover tela/app de QR code
Remover auth_info.json e pasta /auth
Remover connection_state, outbox do schema

Lições Críticas Aprendidas (do prompt de referência)
Webhook GET — retornar hub.challenge como text/plain, NUNCA como JSON
Firma HMAC — calcular sobre req.text() raw, nunca JSON re-serializado
200 imediato — responder antes de processar LLM (timeout de ~10s da Meta)
Dedup — marcar wa_message_id como processado ANTES da chamada LLM
System User Token — permanente, não token "test" de 24h
Ventana de 24h — sem template, sem reply após 24h sem mensagem do cliente
Next.js 16 — params é Promise, serverExternalPackages para native modules

Observações Importantíssimas
Webhook é público (HTTPs). O endpoint POST é protegido por HMAC. O dashboard NÃO tem auth — documentar necessidade de proxy reverso com basic auth ou Cloudflare Access.
O webhook é ÚNICO para todas as accounts. O roteamento multi-tenant é feito pelo phone_number_id no payload.
A tela de "conexão" muda de QR code para formulário de configuração das chaves da Meta.
A Meta só aceita webhooks por HTTPS. Em dev: ngrok. Em prod: já tem Caddy com TLS.
Manter 100% da lógica de delivery (Ana, cardápio, pedidos) intacta.

---

Os 4 Prompts (copiar direto pro Antigravity IDE)
🧠 Prompt 1 — Senior Solution Architect
Skill: claude-superskills → senior-solution-architect

---

Contexto: O G7 Menu (g7menu.com.br) é um SaaS multi-tenant de delivery com IA, forked do WACRM/Dialogu. Stack: Next.js 16 + React 19 + Supabase Cloud + Tailwind v4 + TypeScript. Atualmente usa Baileys (WhatsApp Web não-oficial, com QR code, socket, auth_info.json) para conectar os números dos clientes.
 (3/8)
Problema: Baileys causa bloqueios de números, perda de sessão, instabilidade. Meta está endurecendo bloqueio de clientes não-oficiais.

Objetivo: Migrar para Meta WhatsApp Cloud API (Graph API v21.0) — oficial, token permanente, webhook HTTP, sem socket, sem QR.

Arquitetura alvo:
Webhook único (/api/webhook) para todas as accounts
Roteamento multi-tenant pelo phone_number_id no payload da Meta
Cada account armazena suas próprias credenciais no Supabase (whatsapp_phone_number_id, whatsapp_access_token, whatsapp_app_secret)
Funções de envio (sendTextMessage) recebem credentials como parâmetro, não leem env vars
HMAC-SHA256 com o app_secret da account específica
Dedup por wa_message_id (tabela whatsapp_processed_messages)
200 imediato antes de processar LLM (timeout de ~10s da Meta)
Manter 100% da lógica de delivery (Ana, cardápio, pedidos, buildDeliverySystemPrompt, processOrderCommand)

Tarefa: Produza um documento de arquitetura detalhado cobrindo:
Análise de impacto — liste cada arquivo que precisa ser CRIADO, MODIFICADO, REMOVIDO ou MANTIDO
Arquitetura do webhook multi-tenant — fluxo completo, roteamento, cache de credenciais, tratamento de erros
Segurança — HMAC, armazenamento seguro de tokens, RLS policies
Adaptação do auto-reply existente — onde o dispatchInboundToAiReply muda
Estrutura de diretórios final
Estratégia de deploy — env vars, webhook no Meta, ngrok, Caddy
Plano de rollback — flag whatsapp_configured para alternar entre modos

Seja específico: nomeie arquivos, funções, interfaces TypeScript, variáveis, queries SQL.

---

⚡ Prompt 2 — Executing Plans (Fase 1: Core)
Skill: claude-superskills → executing-plans

---

Leia o documento de arquitetura gerado pelo Prompt 1 (senior-solution-architect). Agora implemente a Fase 1 — módulos core da Meta API.

Ordem de implementação:

Migration SQL
 — supabase/migrations/038_whatsapp_meta_api.sql: (4/8)
Adicionar colunas na tabela accounts: whatsapp_phone_number_id, whatsapp_waba_id, whatsapp_access_token, whatsapp_app_secret, whatsapp_display_phone_number, whatsapp_verified_name, whatsapp_quality_rating, whatsapp_configured (default false), whatsapp_webhook_verify_token
Criar whatsapp_processed_messages (wa_message_id PK, account_id FK, processed_at)
Criar função get_account_by_phone_number_id(p_phone_number_id TEXT)

src/lib/meta/verify.ts
 — verificação HMAC-SHA256:
verifySignature(rawBody, signatureHeader, appSecret): boolean
Usar crypto.timingSafeEqual
Calcular HMAC sobre body raw, nunca JSON re-serializado

src/lib/meta/client.ts
 — cliente Graph API:
sendTextMessage(credentials: MetaCredentials, to: string, body: string): { wa_message_id: string }
getPhoneNumberInfo(credentials: MetaCredentials): { display_phone_number, verified_name, quality_rating }
Funções RECEBEM credentials como parâmetro (não leem env vars)
Endpoint: https://graph.facebook.com/v21.0/{phoneNumberId}/messages

src/lib/meta/multi-tenant.ts
 — roteamento multi-tenant:
getAccountByPhoneNumberId(phoneNumberId): AccountWhatsAppConfig | null
getCredentialsForAccount(accountId): MetaCredentials | null
Cache simples em memória com TTL de 5min
Usar createClient() do Supabase server client

src/lib/meta/handler.ts
 — processamento de payloads:
processWebhookPayload(payload, accountConfig)
Validar objeto, processar statuses (log), mapear contacts
Para cada mensagem: filtrar text (v1), dedup, getOrCreateConversation, insertMessage, verificar modo AI/HUMAN
Se AI: chamar LLM com buildDeliverySystemPrompt(), guardar resposta, enviar via sendTextMessage() com as credenciais da account
IMPORTANTE: adaptar handleIncomingMessage para usar as credenciais da account, não env vars

src/app/api/webhook/route.ts
 — endpoint webhook: (5/8)
GET: validar hub.mode, hub.verify_token, retornar hub.challenge como text/plain (nunca JSON)
POST: ler raw body com req.text(), extrair phone_number_id do payload, buscar account config, verificar HMAC, void processWebhookPayload() + 200
Se falhar HMAC: 401. Se account não encontrada: 404.

Regras: NÃO modificar lógica de delivery. NÃO remover Baileys ainda. NÃO usar env vars globais para credenciais. Após cada módulo, npx tsc --noEmit.

---

⚡ Prompt 3 — Executing Plans (Fase 2: Dashboard + Config)
Skill: claude-superskills → executing-plans

---

Com os módulos core da Fase 1 prontos, implemente a interface de configuração e adaptação do dashboard.

Página de Configuração do WhatsApp (SUPER ADMIN)

Criar ou adaptar /admin/accounts/[id]/whatsapp
Formulário: Phone Number ID, WABA ID, Access Token, App Secret, Verify Token
Botão "Testar Conexão" → chama getPhoneNumberInfo() → exibe número + quality rating
Ao salvar: atualiza colunas whatsapp_* na accounts
Se já configurado: exibe status com opção "Reconfigurar"
Aviso de segurança: "Este token dá acesso total ao número"

API Routes de Admin

PUT /api/admin/accounts/[id]/whatsapp — salva credenciais, testa conexão, retorna resultado
GET /api/admin/accounts/[id]/whatsapp/status — retorna { configured, displayPhone?, quality?, error? }

Substituir Tela de QR Code

Onde hoje tem QR code: se whatsapp_configured = true, mostrar badge "✅ WhatsApp conectado via API Oficial"
Se false: mostrar "Configurar WhatsApp no painel do SUPER ADMIN"
Remover UI de QR code, timer de expiração, instruções de escaneamento

ConnectionGate / ConfigScreen

Componente que mostra checklist de configuração
Exibe URL do webhook (https://g7menu.com.br/api/webhook) e o verify_token para copiar (6/8)
Passos numerados: 1) Criar app em developers.facebook.com 2) Adicionar WhatsApp 3) Copiar IDs 4) Gerar System User Token 5) Configurar webhook

Header do Dashboard

Exibir display_phone_number da account
Botão "Testar Conexão" (reativo)
Badge 🟢 Conectado / 🔴 Erro

Regras: NÃO modificar cores/temas (laranja #FF6B35). NÃO quebrar dashboard existente. Formulário de configuração é ONLY para SUPER ADMIN.

---

⚡ Prompt 4 — Executing Plans (Fase 3: Remover Baileys)
Skill: claude-superskills → executing-plans

---

Com as Fases 1 e 2 funcionando, remova todo o código legado do Baileys.

Remover dependência:
 npm uninstall @whiskeysockets/baileys

Remover arquivos:

src/lib/whatsapp/ (socket Baileys)
src/components/QRScreen.tsx ou similar
src/app/api/whatsapp/status/route.ts (se específico Baileys)
Pasta auth/ ou whatsapp-auth/ (sessão)
Código de connection_state, outbox, auth_info.json

Migration de limpeza:
 supabase/migrations/039_remove_baileys.sql — remover tabelas/colunas específicas do Baileys

Atualizar README.md:
 remover instruções de QR, adicionar setup da Meta API, troubleshooting (erro 131047 da janela de 24h, token expirado, webhook 403)

Atualizar .env.example:
 adicionar vars da Meta, remover vars do Baileys

Validar:
 npx tsc --noEmit + npm run build — zero erros, zero imports de Baileys

Regras: Só remover o que é exclusivo do Baileys. Manter src/lib/meta/ intacto. Manter toda lógica de delivery. Interface de conversas continua igual.