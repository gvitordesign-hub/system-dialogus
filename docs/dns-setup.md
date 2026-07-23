# Configuração de DNS no Cloudflare

Este guia orienta o Super Admin sobre o apontamento de DNS e geração de credenciais no Cloudflare para habilitar certificados SSL automáticos e suporte a subdomínios wildcard.

## Pré-requisitos
* Domínio registrado (ex: `delivery.app`)
* Conta no Cloudflare com o domínio adicionado
* Servidor VPS (ex: Hostinger) com IP público fixo

---

## Passo 1 — Apontamento de Registros DNS

No painel do Cloudflare, navegue até a aba **DNS → Records** e adicione os seguintes registros:

1. **Domínio Principal (A Record):**
   * **Type:** `A`
   * **Name:** `@` (ou `delivery.app`)
   * **Content:** `[IP_DA_VPS]` (ex: `185.213.12.34`)
   * **Proxy status:** `DNS Only` (Desative o proxy laranja para permitir que o Caddy gerencie a validação do SSL).

2. **Subdomínios Wildcard (CNAME Record):**
   * **Type:** `CNAME`
   * **Name:** `*`
   * **Target:** `delivery.app`
   * **Proxy status:** `DNS Only` (Desative o proxy laranja).

---

## Passo 2 — Geração do API Token do Cloudflare

Para permitir que o Caddy use o desafio de DNS (DNS-01) do Let's Encrypt para emitir certificados wildcard `*.delivery.app`, você deve fornecer um token com permissão de edição de DNS.

1. No painel do Cloudflare, clique no ícone do seu perfil no canto superior direito e selecione **My Profile**.
2. Vá em **API Tokens** e clique em **Create Token**.
3. Escolha o template **Edit zone DNS** (ou crie um token customizado).
4. Configure as seguintes permissões:
   * **Permissions:**
     * `Zone` — `DNS` — `Edit`
   * **Zone Resources:**
     * `Include` — `Specific zone` — `[Seu Domínio: delivery.app]`
5. Clique em **Continue to summary** e depois em **Create Token**.
6. Copie o token gerado (ele é mostrado apenas uma vez).

---

## Passo 3 — Configuração no Servidor VPS

1. No arquivo `.env` localizado na pasta do projeto na VPS, configure a chave obtida:
   ```env
   CF_API_TOKEN=seu-api-token-do-cloudflare
   DOMAIN=delivery.app
   ```
2. Inicie os containers com `docker compose up -d`.
3. Verifique o status do redirecionamento seguro:
   ```bash
   curl -I https://delivery.app/api/health
   ```
   Deve responder com cabeçalho `200 OK` e corpo JSON `{"status":"ok", ...}`.
