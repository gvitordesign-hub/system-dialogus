import { NextRequest, NextResponse } from 'next/server';
import { getAccountByPhoneNumberId } from '@/lib/meta/multi-tenant';
import { verifySignature } from '@/lib/meta/verify';
import { processWebhookPayload } from '@/lib/meta/handler';
import { WebhookContext } from '@/lib/meta/types';

/**
 * GET /api/webhook — Endpoint de verificação de Webhook da Meta WhatsApp Cloud API.
 * A Meta faz uma requisição GET ao cadastrar ou validar a URL no Meta Developers.
 *
 * NOTA: O GET da Meta NÃO envia `phone_number_id`. A verificação é realizada
 * comparando `hub.verify_token` contra a variável de ambiente GLOBAL `META_WEBHOOK_VERIFY_TOKEN`.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  const globalVerifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (mode === 'subscribe' && token && globalVerifyToken && token === globalVerifyToken) {
    console.log('[webhook/GET] Webhook verificado com sucesso pela Meta.');
    // IMPORTANTE: Retornar hub.challenge obrigatoriamente como text/plain, NUNCA como JSON
    return new NextResponse(challenge ?? '', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  console.warn('[webhook/GET] Falha na verificação do token do webhook.');
  return new NextResponse('forbidden', { status: 403 });
}

/**
 * POST /api/webhook — Endpoint de recebimento de notificações de mensagens da Meta.
 */
export async function POST(req: NextRequest) {
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch (err) {
    console.error('[webhook/POST] Erro ao ler raw body:', err);
    return NextResponse.json({ ok: false, error: 'invalid body' }, { status: 400 });
  }

  let payload: any = null;
  try {
    payload = JSON.parse(rawBody);
  } catch (err) {
    console.error('[webhook/POST] JSON inválido recebido no webhook');
    return NextResponse.json({ ok: false, error: 'invalid json' }, { status: 400 });
  }

  // Extrair phone_number_id do payload da Meta
  const entry = payload?.entry?.[0];
  const change = entry?.changes?.[0];
  const phoneNumberId = change?.value?.metadata?.phone_number_id;

  if (!phoneNumberId) {
    // Se não for um payload de mensagem do WhatsApp (ex: eventos de status sem metadata), apenas responde 200 OK
    return NextResponse.json({ ok: true, message: 'no phone_number_id' }, { status: 200 });
  }

  // Buscar configurações da Account correspondente ao phone_number_id
  const accountConfig = await getAccountByPhoneNumberId(phoneNumberId);

  // ❌ EDGE CASE: Account não encontrada no banco de dados para este phone_number_id
  if (!accountConfig) {
    console.error(`[webhook/POST] Phone number ${phoneNumberId} não vinculado a nenhuma account ativa.`);
    // SEMPRE responder 200 OK para evitar que a Meta re-envie a mensagem repetidamente por 7 dias
    return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
  }

  // Verificar assinatura HMAC-SHA256 se a account possuir appSecret configurado
  if (accountConfig.appSecret) {
    const signatureHeader = req.headers.get('x-hub-signature-256');
    const isValid = verifySignature(rawBody, signatureHeader, accountConfig.appSecret);

    if (!isValid) {
      console.error(`[webhook/POST] Assinatura HMAC inválida para a account ${accountConfig.id}`);
      // Em produção, se a assinatura for inválida, loga o erro mas pode retornar 200 ou 401.
      // Retornamos 401 para proteger contra spoofing.
      return NextResponse.json({ ok: false, error: 'invalid signature' }, { status: 401 });
    }
  }

  // Montar o WebhookContext propagado por todo o pipeline
  const ctx: WebhookContext = {
    accountId: accountConfig.id,
    credentials: {
      accessToken: accountConfig.accessToken,
      phoneNumberId: accountConfig.phoneNumberId,
      appSecret: accountConfig.appSecret || undefined,
    },
    displayPhoneNumber: accountConfig.displayPhoneNumber || '',
  };

  // Disparar o processamento do payload de forma ASSÍNCRONA e NÃO-BLOQUEANTE
  void processWebhookPayload(payload, ctx).catch((err) => {
    console.error(`[webhook/POST] Exceção no processamento assíncrono para account ${ctx.accountId}:`, err);
  });

  // Responder 200 OK IMEDIATAMENTE perante a Meta (< 10s)
  return NextResponse.json({ ok: true }, { status: 200 });
}
