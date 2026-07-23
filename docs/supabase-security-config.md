# S2.4 — Configuração de Segurança Supabase

Estas configurações devem ser aplicadas **manualmente no painel do Supabase** (não são alterações de código).

---

## 1. Authentication → Settings

| Campo | Valor recomendado |
|---|---|
| **JWT expiry (access token)** | `3600` (1 hora) |
| **Refresh token reuse interval** | `10` segundos |
| **Refresh token expiry** | `604800` (7 dias) |
| **Email OTP expiration** | `600` (10 minutos) |
| **Secure email change** | Habilitado |

### Como chegar lá
Supabase Dashboard → Authentication → Configuration → Auth Providers → Sessions

---

## 2. Authentication → Providers → Email

| Campo | Valor |
|---|---|
| **Confirm email** | Habilitado (obrigatório em produção) |
| **Secure email change** | Habilitado |
| **Double confirm email changes** | Habilitado |

### SMTP em produção
Configure um servidor SMTP real para que os e-mails de confirmação cheguem:
- Resend (recomendado): smtp.resend.com:587
- SendGrid: smtp.sendgrid.net:587
- Amazon SES: email-smtp.<region>.amazonaws.com:587

Caminho: Authentication → Configuration → SMTP Settings

---

## 3. SQL Editor — Limpeza de contas não verificadas (opcional)

AVISO: Só execute após confirmar que o SMTP está funcional.

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
  'cleanup-unverified-accounts',
  '0 */6 * * *',
  $$
    DELETE FROM auth.users
    WHERE email_confirmed_at IS NULL
      AND created_at < NOW() - INTERVAL '24 hours';
  $$
);
```

---

## 4. RLS — Verificação

```sql
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = false
ORDER BY tablename;
```

---

## Checklist Final

- [ ] JWT expiry 1h
- [ ] Email OTP expiry 10 min
- [ ] Confirm email habilitado
- [ ] Secure email change habilitado
- [ ] SMTP real configurado
- [ ] RLS ativo em todas as tabelas públicas
