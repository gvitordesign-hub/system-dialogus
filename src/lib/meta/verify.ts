import crypto from 'crypto';

/**
 * Valida a assinatura HMAC-SHA256 enviada pela Meta no header `x-hub-signature-256`.
 * A verificação DEVE ser realizada usando o corpo RAW (texto puro) da requisição.
 *
 * @param rawBody - O corpo bruto da requisição HTTP (req.text())
 * @param signatureHeader - O header `x-hub-signature-256` (formato: "sha256=<hash>")
 * @param appSecret - O App Secret da Meta cadastrado para a account
 * @returns boolean indicando se a assinatura é válida
 */
export function verifySignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  appSecret: string | null | undefined
): boolean {
  if (!signatureHeader || !appSecret) {
    return false;
  }

  const parts = signatureHeader.split('=');
  if (parts.length !== 2 || parts[0] !== 'sha256') {
    return false;
  }

  const signatureHash = parts[1];

  const expectedHash = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody, 'utf8')
    .digest('hex');

  try {
    const signatureBuffer = Buffer.from(signatureHash, 'hex');
    const expectedBuffer = Buffer.from(expectedHash, 'hex');

    if (signatureBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
  } catch (error) {
    console.error('[meta/verify] Erro ao validar assinatura HMAC:', error);
    return false;
  }
}
