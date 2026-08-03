/**
 * Módulo de Transcrição de Áudio (Speech-To-Text) para o G7 Menu.
 * Converte notas de voz recebidas do WhatsApp em texto usando a API Whisper/OpenAI.
 */

export interface TranscribeAudioArgs {
  buffer: Buffer;
  mimeType?: string;
  apiKey?: string;
}

/**
 * Realiza a transcrição de um buffer de áudio (.ogg, .mp3, .wav) para texto.
 *
 * @param args - Buffer de áudio e chave de API (OpenAI)
 * @returns O texto transcrito ou null em caso de falha
 */
export async function transcribeAudio(args: TranscribeAudioArgs): Promise<string | null> {
  const apiKey = args.apiKey || process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.warn('[ai/stt] Nenhuma chave de API (OPENAI_API_KEY) configurada para transcrição de áudio.');
    return null;
  }

  try {
    // Determinar extensão apropriada a partir do mimeType (padrão WhatsApp é audio/ogg)
    let filename = 'audio.ogg';
    if (args.mimeType?.includes('mp3')) filename = 'audio.mp3';
    else if (args.mimeType?.includes('wav')) filename = 'audio.wav';
    else if (args.mimeType?.includes('m4a')) filename = 'audio.m4a';

    // Construir FormData com o arquivo binário
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(args.buffer)], { type: args.mimeType || 'audio/ogg' });
    formData.append('file', blob, filename);
    formData.append('model', 'whisper-1');
    formData.append('language', 'pt'); // Força detecção/transcrição em Português para melhor precisão no delivery

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error('[ai/stt] Erro na API Whisper da OpenAI:', errBody);
      return null;
    }

    const data = await res.json();
    return data.text ? data.text.trim() : null;
  } catch (err) {
    console.error('[ai/stt] Exceção ao transcrever áudio:', err);
    return null;
  }
}
