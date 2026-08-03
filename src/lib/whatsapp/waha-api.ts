/**
 * Módulo de Integração com o WAHA (WhatsApp HTTP API - NOWEB engine)
 */

interface SendWahaMessageParams {
  apiUrl: string;
  session?: string;
  apiKey?: string;
  phone: string;
  text: string;
}

import { isDeliverableUrl } from '@/lib/webhooks/ssrf';

export async function sendWahaTextMessage({
  apiUrl,
  session = 'default',
  apiKey,
  phone,
  text,
}: SendWahaMessageParams) {
  if (!(await isDeliverableUrl(apiUrl))) {
    throw new Error('WAHA API URL resolves to a private or unroutable address (SSRF guard triggered)');
  }

  const cleanPhone = phone.replace(/\D/g, '');
  const chatId = cleanPhone.includes('@c.us') ? cleanPhone : `${cleanPhone}@c.us`;

  const baseUrl = apiUrl.endsWith('/') ? apiUrl.slice(0, -1) : apiUrl;
  const endpoint = `${baseUrl}/api/sendText`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['X-Api-Key'] = apiKey;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      session,
      chatId,
      text,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`WAHA sendText failed (${response.status}): ${errorText}`);
  }

  return response.json();
}

export async function getWahaSessionStatus(apiUrl: string, session = 'default', apiKey?: string) {
  if (!(await isDeliverableUrl(apiUrl))) {
    return { status: 'STOPPED', error: 'WAHA API URL resolves to a private or unroutable address' };
  }

  const baseUrl = apiUrl.endsWith('/') ? apiUrl.slice(0, -1) : apiUrl;
  const endpoint = `${baseUrl}/api/sessions/${session}`;

  const headers: Record<string, string> = {};
  if (apiKey) {
    headers['X-Api-Key'] = apiKey;
  }

  const response = await fetch(endpoint, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    return { status: 'STOPPED', error: `HTTP ${response.status}` };
  }

  return response.json();
}
