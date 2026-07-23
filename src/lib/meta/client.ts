import { MetaCredentials, MetaPhoneNumberInfo, MetaSendMessageResponse } from './types';

const GRAPH_API_VERSION = process.env.META_GRAPH_VERSION || 'v21.0';
const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

/**
 * Envia uma mensagem de texto simples via Meta WhatsApp Cloud API (Graph API v21.0).
 *
 * @param credentials - Objeto de credenciais da Account específica (NÃO lê env vars)
 * @param to - Número do destinatário no formato internacional sem + (ex: 5511999999999)
 * @param body - Conteúdo em texto da mensagem
 * @returns Objeto com wa_message_id gerado pela Meta
 */
export async function sendTextMessage(
  credentials: MetaCredentials,
  to: string,
  body: string
): Promise<{ wa_message_id: string }> {
  if (!credentials.phoneNumberId || !credentials.accessToken) {
    throw new Error('[meta/client] Credenciais incompletas (phoneNumberId ou accessToken ausentes).');
  }

  // Remove caracteres não-numéricos do telefone
  const cleanTo = to.replace(/\D/g, '');

  const url = `${GRAPH_BASE_URL}/${credentials.phoneNumberId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: cleanTo,
    type: 'text',
    text: {
      preview_url: false,
      body: body,
    },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${credentials.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data: MetaSendMessageResponse = await response.json();

  if (!response.ok || data.error) {
    const errorMsg = data.error?.message || `Erro HTTP ${response.status}`;
    const errorCode = data.error?.code ? ` (código ${data.error.code})` : '';
    console.error('[meta/client] Falha ao enviar mensagem via Graph API:', data.error);
    throw new Error(`Falha no envio via Meta API: ${errorMsg}${errorCode}`);
  }

  const messageId = data.messages?.[0]?.id;
  if (!messageId) {
    throw new Error('[meta/client] Meta API não retornou wa_message_id válido.');
  }

  return { wa_message_id: messageId };
}

/**
 * Consulta informações e qualidade do número de telefone configurado na Meta.
 *
 * @param credentials - Credenciais da Account específica
 * @returns MetaPhoneNumberInfo com display_phone_number, verified_name e quality_rating
 */
export async function getPhoneNumberInfo(
  credentials: MetaCredentials
): Promise<MetaPhoneNumberInfo> {
  if (!credentials.phoneNumberId || !credentials.accessToken) {
    throw new Error('[meta/client] Credenciais incompletas para consultar número.');
  }

  const url = `${GRAPH_BASE_URL}/${credentials.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${credentials.accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    const errorMsg = data.error?.message || `Erro HTTP ${response.status}`;
    console.error('[meta/client] Falha ao obter informações do número:', data.error);
    throw new Error(`Falha na Meta API: ${errorMsg}`);
  }

  return {
    id: data.id,
    display_phone_number: data.display_phone_number || '',
    verified_name: data.verified_name || '',
    quality_rating: data.quality_rating || 'UNKNOWN',
  };
}
