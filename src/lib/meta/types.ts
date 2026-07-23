/**
 * Tipos e Interfaces para Meta WhatsApp Cloud API (Graph API v21.0)
 */

export interface MetaCredentials {
  accessToken: string;
  phoneNumberId: string;
  appSecret?: string;
}

export interface AccountWhatsAppConfig {
  id: string;
  name: string;
  phoneNumberId: string;
  wabaId: string | null;
  accessToken: string;
  appSecret: string | null;
  displayPhoneNumber: string | null;
  verifiedName: string | null;
  qualityRating: string | null;
  configured: boolean;
  webhookVerifyToken?: string | null;
}

export interface WebhookContext {
  accountId: string;
  credentials: MetaCredentials;
  displayPhoneNumber: string;
}

export interface MetaPhoneNumberInfo {
  id: string;
  display_phone_number: string;
  verified_name: string;
  quality_rating: string;
}

export interface MetaSendMessageResponse {
  messaging_product: string;
  contacts?: Array<{ input: string; wa_id: string }>;
  messages?: Array<{ id: string }>;
  error?: {
    message: string;
    type: string;
    code: number;
    fbtrace_id: string;
  };
}
