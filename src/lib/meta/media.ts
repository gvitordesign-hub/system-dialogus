/**
 * Utilitários para download de mídias (áudio, imagens, documentos)
 * via Meta WhatsApp Cloud API (Graph API v21.0).
 */

interface MetaMediaUrlResponse {
  url?: string;
  mime_type?: string;
  sha256?: string;
  file_size?: number;
  id?: string;
  error?: any;
}

/**
 * Obtém os bytes de um arquivo de mídia armazenado na infraestrutura da Meta.
 *
 * @param mediaId - ID da mídia retornado no payload da mensagem do WhatsApp (msg.audio.id, msg.image.id)
 * @param accessToken - Token de Acesso permanente do WhatsApp da conta
 * @returns Buffer com os dados binários da mídia e o mime_type
 */
export async function downloadMetaMedia(
  mediaId: string,
  accessToken: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  try {
    // Passo 1: Consultar a URL temporária de download do objeto de mídia
    const metaUrl = `https://graph.facebook.com/v21.0/${mediaId}`;
    const infoRes = await fetch(metaUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!infoRes.ok) {
      const errText = await infoRes.text();
      console.error(`[meta/media] Erro ao buscar URL da mídia ${mediaId}:`, errText);
      return null;
    }

    const infoData: MetaMediaUrlResponse = await infoRes.json();
    if (!infoData.url) {
      console.error(`[meta/media] URL de mídia não retornada para ${mediaId}`);
      return null;
    }

    // Passo 2: Baixar os bytes do arquivo usando a URL de download fornecida
    const fileRes = await fetch(infoData.url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!fileRes.ok) {
      console.error(`[meta/media] Erro ao baixar arquivo de mídia ${mediaId}:`, fileRes.statusText);
      return null;
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return {
      buffer,
      mimeType: infoData.mime_type || 'audio/ogg',
    };
  } catch (err) {
    console.error(`[meta/media] Exceção ao baixar mídia ${mediaId}:`, err);
    return null;
  }
}
