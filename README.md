# G7 Menu — Delivery SaaS Multi-tenant com Atendimento IA via WhatsApp

> Plataforma de Delivery Multi-tenant com Atendimento Automatizado por IA (Atendenta "Ana") integrado à **Meta WhatsApp Cloud API (Graph API v21.0)** oficial.

---

## ⚡ Conexão Oficial Meta WhatsApp Cloud API (Graph API v21.0)

O G7 Menu utiliza a **API Oficial da Meta** (sem Baileys, sem leituras de QR Code instáveis, sem risco de bloqueio de chips).

### ⚙️ Arquitetura Multi-Tenant de Webhook

- **Webhook Único:** Todas as contas compartilham o mesmo endpoint de Webhook:
  `https://g7menu.com.br/api/webhook`
- **Roteamento Inteligente:** O servidor identifica a account proprietária a partir do `phone_number_id` enviado pela Meta no payload.
- **Tokens por Account:** Cada restaurante armazena suas próprias credenciais (`phone_number_id`, `access_token`, `app_secret`) no Supabase, gerenciadas pelo Super Admin.
- **Validação de Webhook GET:** O endpoint GET de verificação utiliza a variável de ambiente global `META_WEBHOOK_VERIFY_TOKEN`.

---

## 🔧 Passo a Passo para Configuração de um Novo Restaurante / Account

1. **Acessar o Meta Developers:**
   - Crie um app do tipo *Empresa* em [developers.facebook.com](https://developers.facebook.com).
   - Adicione o produto **WhatsApp**.
2. **Obter Credenciais:**
   - Copie o **Phone Number ID** e o **WABA ID**.
   - No Meta Business Suite, crie um **System User** e gere um **Token de Acesso Permanente** com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`.
   - Copie o **App Secret** nas configurações do aplicativo Meta.
3. **Configurar o Webhook no Meta Developers:**
   - **Callback URL:** `https://g7menu.com.br/api/webhook`
   - **Verify Token:** Insira o valor configurado na env var `META_WEBHOOK_VERIFY_TOKEN`.
   - **Campos para Subscrever:** Marque `messages`.
4. **Cadastrar no Painel do Super Admin:**
   - Acesse `/admin/accounts/[id]/whatsapp` no G7 Menu.
   - Insira o Phone Number ID, WABA ID, Access Token e App Secret.
   - Clique em **"Testar Conexão & Salvar Credenciais"**.

---

## 🛠️ Guia de Resolução de Problemas (Troubleshooting)

### 🚨 Erro 131047 — Janela de 24 Horas Expirada
- **Sintoma:** O envio de mensagem de texto livre falha com o código `131047` da Meta.
- **Causa:** A Meta permite o envio de mensagens de texto livre apenas dentro de **24 horas** após a última mensagem enviada pelo cliente.
- **Solução:** Para iniciar conversas ativas ou falar com clientes após 24h de inatividade, utilize mensagens de modelo (**Templates**) previamente aprovadas no Meta Developers.

### 🔑 Token Expirado ou Inválido
- **Sintoma:** Chamadas à API da Meta retornam erro de autenticação (`code 190` ou `OAuthException`).
- **Causa:** Uso de token temporário de teste de 24h ou token de System User revogado.
- **Solução:** Gere um **System User Token permanente** no Meta Business Suite e recadastre no painel do Super Admin.

### 🔒 Webhook Retornando HTTP 403 Forbidden
- **Sintoma:** O Meta Developers exibe falha ao salvar a URL do Webhook.
- **Causa:** O token enviado no campo `Verify Token` não coincide com a variável de ambiente `META_WEBHOOK_VERIFY_TOKEN` configurada no servidor.
- **Solução:** Verifique a variável `META_WEBHOOK_VERIFY_TOKEN` no `.env` / VPS e garanta que seja idêntica à inserida no Meta Developers.

---

## 🧰 Stack Tecnológico

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Estilização:** Tailwind CSS 4 (Vanilla CSS OKLCH)
- **Banco de Dados:** Supabase Cloud (PostgreSQL + RLS)
- **WhatsApp:** Meta WhatsApp Cloud API (Graph API v21.0)
- **Inteligência Artificial:** OpenRouter API (DeepSeek v4) — Atendenta "Ana"
- **Deploy:** Hostinger VPS (Docker Compose + Caddy TLS)
