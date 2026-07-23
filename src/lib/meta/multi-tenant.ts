import { supabaseAdmin } from '../ai/admin-client';
import { AccountWhatsAppConfig, MetaCredentials } from './types';

// Cache em memória simples com TTL de 5 minutos (300.000 ms)
const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const accountByPhoneCache = new Map<string, CacheEntry<AccountWhatsAppConfig>>();
const credentialsByAccountCache = new Map<string, CacheEntry<MetaCredentials>>();

/**
 * Invalida o cache para um phone_number_id ou accountId específico, ou limpa todo o cache se nenhum parâmetro for fornecido.
 */
export function clearAccountConfigCache(key?: string): void {
  if (!key) {
    accountByPhoneCache.clear();
    credentialsByAccountCache.clear();
    return;
  }
  accountByPhoneCache.delete(key);
  credentialsByAccountCache.delete(key);
}

/**
 * Resolve as configurações de WhatsApp da Account a partir do `whatsapp_phone_number_id` recebido no webhook da Meta.
 *
 * @param phoneNumberId - O ID do telefone enviado no metadata do webhook
 * @returns AccountWhatsAppConfig ou null se não for encontrada/não configurada
 */
export async function getAccountByPhoneNumberId(
  phoneNumberId: string
): Promise<AccountWhatsAppConfig | null> {
  if (!phoneNumberId) return null;

  // 1. Inspecionar cache em memória
  const cached = accountByPhoneCache.get(phoneNumberId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  try {
    const supabase = supabaseAdmin();

    const { data, error } = await supabase
      .from('accounts')
      .select(`
        id,
        name,
        whatsapp_phone_number_id,
        whatsapp_waba_id,
        whatsapp_access_token,
        whatsapp_app_secret,
        whatsapp_display_phone_number,
        whatsapp_verified_name,
        whatsapp_quality_rating,
        whatsapp_configured,
        whatsapp_webhook_verify_token
      `)
      .eq('whatsapp_phone_number_id', phoneNumberId)
      .eq('whatsapp_configured', true)
      .maybeSingle();

    if (error) {
      console.error(`[meta/multi-tenant] Erro no Supabase para phone_number_id ${phoneNumberId}:`, error);
      return null;
    }

    if (!data || !data.whatsapp_phone_number_id || !data.whatsapp_access_token) {
      return null;
    }

    const config: AccountWhatsAppConfig = {
      id: data.id,
      name: data.name || '',
      phoneNumberId: data.whatsapp_phone_number_id,
      wabaId: data.whatsapp_waba_id || null,
      accessToken: data.whatsapp_access_token,
      appSecret: data.whatsapp_app_secret || null,
      displayPhoneNumber: data.whatsapp_display_phone_number || null,
      verifiedName: data.whatsapp_verified_name || null,
      qualityRating: data.whatsapp_quality_rating || null,
      configured: Boolean(data.whatsapp_configured),
      webhookVerifyToken: data.whatsapp_webhook_verify_token || null,
    };

    // Guardar no cache por 5 minutos
    accountByPhoneCache.set(phoneNumberId, {
      data: config,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return config;
  } catch (err) {
    console.error(`[meta/multi-tenant] Exceção ao resolver account para phone_number_id ${phoneNumberId}:`, err);
    return null;
  }
}

/**
 * Busca credenciais de envio da Meta para uma account ID específica.
 *
 * @param accountId - ID da account no Supabase
 * @returns MetaCredentials ou null se não encontrada
 */
export async function getCredentialsForAccount(
  accountId: string
): Promise<MetaCredentials | null> {
  if (!accountId) return null;

  const cached = credentialsByAccountCache.get(accountId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  try {
    const supabase = supabaseAdmin();

    const { data, error } = await supabase
      .from('accounts')
      .select('whatsapp_phone_number_id, whatsapp_access_token, whatsapp_app_secret, whatsapp_configured')
      .eq('id', accountId)
      .maybeSingle();

    if (error || !data || !data.whatsapp_configured || !data.whatsapp_phone_number_id || !data.whatsapp_access_token) {
      return null;
    }

    const credentials: MetaCredentials = {
      phoneNumberId: data.whatsapp_phone_number_id,
      accessToken: data.whatsapp_access_token,
      appSecret: data.whatsapp_app_secret || undefined,
    };

    credentialsByAccountCache.set(accountId, {
      data: credentials,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return credentials;
  } catch (err) {
    console.error(`[meta/multi-tenant] Exceção ao buscar credenciais para account ${accountId}:`, err);
    return null;
  }
}
