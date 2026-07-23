import { NextRequest, NextResponse } from 'next/server';
import { checkSuperAdmin } from '@/lib/auth/admin-check';
import { supabaseAdmin } from '@/lib/ai/admin-client';
import { getPhoneNumberInfo } from '@/lib/meta/client';
import { clearAccountConfigCache } from '@/lib/meta/multi-tenant';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/admin/accounts/[id]/whatsapp
 * Retorna o status de configuração da Meta WhatsApp API da account.
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
  const isAdmin = await checkSuperAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: 'Acesso não autorizado. Requer Super Admin.' }, { status: 403 });
  }

  const { id } = await params;
  const db = supabaseAdmin();

  const { data: account, error } = await db
    .from('accounts')
    .select(`
      whatsapp_phone_number_id,
      whatsapp_waba_id,
      whatsapp_display_phone_number,
      whatsapp_verified_name,
      whatsapp_quality_rating,
      whatsapp_configured,
      whatsapp_webhook_verify_token
    `)
    .eq('id', id)
    .maybeSingle();

  if (error || !account) {
    return NextResponse.json({ error: 'Account não encontrada' }, { status: 404 });
  }

  return NextResponse.json({
    configured: Boolean(account.whatsapp_configured),
    phoneNumberId: account.whatsapp_phone_number_id || null,
    wabaId: account.whatsapp_waba_id || null,
    displayPhoneNumber: account.whatsapp_display_phone_number || null,
    verifiedName: account.whatsapp_verified_name || null,
    qualityRating: account.whatsapp_quality_rating || null,
    webhookVerifyToken: account.whatsapp_webhook_verify_token || null,
  });
}

/**
 * PUT /api/admin/accounts/[id]/whatsapp
 * Salva as credenciais da Meta WhatsApp Cloud API da account e testa a conexão.
 */
export async function PUT(req: NextRequest, { params }: RouteParams) {
  const isAdmin = await checkSuperAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: 'Acesso não autorizado. Requer Super Admin.' }, { status: 403 });
  }

  const { id } = await params;
  let body: any = null;

  try {
    body = await req.json();
  } catch (e) {
    return NextResponse.json({ error: 'JSON inválido no corpo da requisição.' }, { status: 400 });
  }

  const {
    phone_number_id,
    waba_id,
    access_token,
    app_secret,
    verify_token
  } = body;

  if (!phone_number_id || !access_token) {
    return NextResponse.json({
      error: 'Phone Number ID e Access Token são campos obrigatórios.'
    }, { status: 400 });
  }

  // 1. Testar conexão com a Meta Graph API v21.0
  let phoneInfo = null;
  try {
    phoneInfo = await getPhoneNumberInfo({
      phoneNumberId: phone_number_id.trim(),
      accessToken: access_token.trim(),
    });
  } catch (err: any) {
    console.error(`[admin/whatsapp] Falha ao validar credenciais Meta para account ${id}:`, err);
    return NextResponse.json({
      error: `Falha ao conectar com a Meta WhatsApp API: ${err.message || 'Credenciais inválidas'}`
    }, { status: 400 });
  }

  // 2. Atualizar tabela accounts no Supabase
  const db = supabaseAdmin();
  const { error: updateErr } = await db
    .from('accounts')
    .update({
      whatsapp_phone_number_id: phone_number_id.trim(),
      whatsapp_waba_id: waba_id ? waba_id.trim() : null,
      whatsapp_access_token: access_token.trim(),
      whatsapp_app_secret: app_secret ? app_secret.trim() : null,
      whatsapp_display_phone_number: phoneInfo.display_phone_number || null,
      whatsapp_verified_name: phoneInfo.verified_name || null,
      whatsapp_quality_rating: phoneInfo.quality_rating || null,
      whatsapp_configured: true,
      whatsapp_webhook_verify_token: verify_token ? verify_token.trim() : null,
    })
    .eq('id', id);

  if (updateErr) {
    console.error(`[admin/whatsapp] Erro ao salvar credenciais no Supabase para account ${id}:`, updateErr);
    return NextResponse.json({
      error: `Erro ao salvar credenciais no banco de dados: ${updateErr.message}`
    }, { status: 500 });
  }

  // Limpar cache em memória
  clearAccountConfigCache(phone_number_id.trim());
  clearAccountConfigCache(id);

  return NextResponse.json({
    success: true,
    message: 'Credenciais da Meta WhatsApp Cloud API validadas e salvas com sucesso!',
    info: phoneInfo,
  });
}
