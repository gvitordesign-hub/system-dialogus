import { supabaseAdmin } from '../ai/admin-client';
import { WebhookContext } from './types';
import { downloadMetaMedia } from './media';
import { transcribeAudio } from '../ai/stt';
import { scheduleDebouncedAiReply } from './debounce';

/**
 * Processa o payload do Webhook POST da Meta WhatsApp Cloud API.
 *
 * @param payload - O corpo desserializado da requisição do Webhook da Meta
 * @param ctx - O WebhookContext contendo accountId, credentials e displayPhoneNumber
 */
export async function processWebhookPayload(
  payload: any,
  ctx: WebhookContext
): Promise<void> {
  if (!ctx || !ctx.accountId || !ctx.credentials) {
    console.error('[meta/handler] processWebhookPayload chamado sem WebhookContext válido');
    return;
  }

  const entries = payload.entry ?? [];
  for (const entry of entries) {
    const changes = entry.changes ?? [];
    for (const change of changes) {
      if (change.field !== 'messages') continue;

      const value = change.value ?? {};
      const contacts = value.contacts ?? [];
      const messages = value.messages ?? [];

      // Mapeia wa_id do contato para o nome do perfil de WhatsApp (pushName)
      const nameByPhone = new Map<string, string | null>(
        contacts.map((c: any) => [c.wa_id, c.profile?.name ?? null])
      );

      for (const msg of messages) {
        try {
          const pushName = nameByPhone.get(msg.from) ?? null;
          await handleIncomingMessage(msg, pushName, ctx);
        } catch (msgErr) {
          console.error(`[meta/handler] Erro ao processar mensagem ${msg.id}:`, msgErr);
        }
      }
    }
  }
}

/**
 * Processa uma única mensagem de entrada recebida da Meta.
 */
async function handleIncomingMessage(
  msg: any,
  pushName: string | null,
  ctx: WebhookContext
): Promise<void> {
  const db = supabaseAdmin();
  const waMessageId = msg.id;
  const fromPhone = msg.from; // Formato internacional, ex: 5511999999999

  if (!waMessageId || !fromPhone) {
    return;
  }

  // 1. Deduplicação por wa_message_id na tabela whatsapp_processed_messages
  const { error: dedupErr } = await db
    .from('whatsapp_processed_messages')
    .insert({
      wa_message_id: waMessageId,
      account_id: ctx.accountId,
    });

  if (dedupErr) {
    // Se o código de erro for de violação de chave primária (23505), a mensagem já foi processada
    if (dedupErr.code === '23505' || dedupErr.message?.includes('duplicate key')) {
      console.log(`[meta/handler] Mensagem duplicada ignorada: ${waMessageId}`);
      return;
    }
    console.warn(`[meta/handler] Erro ao verificar dedup para ${waMessageId}:`, dedupErr);
  }

  // 2. Extrair texto da mensagem (Suporte para texto, áudio transcrito STT e respostas interativas)
  let textContent = '';
  let contentType = 'text';

  if (msg.type === 'text' && msg.text?.body) {
    textContent = msg.text.body;
  } else if (msg.type === 'audio' && msg.audio?.id) {
    contentType = 'audio';
    console.log(`[meta/handler] Baixando e transcrevendo áudio ${msg.audio.id}...`);
    const downloaded = await downloadMetaMedia(msg.audio.id, ctx.credentials.accessToken);
    if (downloaded) {
      const transcribed = await transcribeAudio({
        buffer: downloaded.buffer,
        mimeType: downloaded.mimeType,
      });
      if (transcribed) {
        console.log(`[meta/handler] Áudio transcrito com sucesso: "${transcribed.slice(0, 50)}..."`);
        textContent = `[Áudio: "${transcribed}"]`;
      } else {
        textContent = `[Áudio recebido (falha na transcrição)]`;
      }
    } else {
      textContent = `[Áudio recebido (falha no download)]`;
    }
  } else if (msg.type === 'interactive') {
    if (msg.interactive?.type === 'button_reply') {
      textContent = msg.interactive.button_reply.title || msg.interactive.button_reply.id;
    } else if (msg.interactive?.type === 'list_reply') {
      textContent = msg.interactive.list_reply.title || msg.interactive.list_reply.id;
    }
  } else if (msg.type === 'button' && msg.button?.text) {
    textContent = msg.button.text;
  } else {
    // Para mídias genéricas (imagem, documento, etc.), registra uma notificação textual básica
    textContent = `[Mensagem do tipo: ${msg.type}]`;
  }

  if (!textContent) return;

  // 3. Buscar ou criar Contato na tabela contacts
  let contactId: string | null = null;
  const cleanPhone = fromPhone.replace(/\D/g, '');

  const { data: existingContact } = await db
    .from('contacts')
    .select('id')
    .eq('account_id', ctx.accountId)
    .eq('phone', cleanPhone)
    .maybeSingle();

  if (existingContact) {
    contactId = existingContact.id;
  } else {
    const { data: newContact, error: createContactErr } = await db
      .from('contacts')
      .insert({
        account_id: ctx.accountId,
        phone: cleanPhone,
        name: pushName || cleanPhone,
      })
      .select('id')
      .single();

    if (createContactErr || !newContact) {
      console.error('[meta/handler] Falha ao criar contato:', createContactErr);
      return;
    }
    contactId = newContact.id;
  }

  // 4. Buscar ou criar Conversa na tabela conversations
  let conversationId: string | null = null;

  const { data: existingConv } = await db
    .from('conversations')
    .select('id')
    .eq('account_id', ctx.accountId)
    .eq('contact_id', contactId)
    .maybeSingle();

  if (existingConv) {
    conversationId = existingConv.id;
  } else {
    const { data: newConv, error: createConvErr } = await db
      .from('conversations')
      .insert({
        account_id: ctx.accountId,
        contact_id: contactId,
        status: 'open',
      })
      .select('id')
      .single();

    if (createConvErr || !newConv) {
      console.error('[meta/handler] Falha ao criar conversa:', createConvErr);
      return;
    }
    conversationId = newConv.id;
  }

  if (!contactId || !conversationId) {
    console.error('[meta/handler] Impossível prosseguir: contactId ou conversationId nulos.');
    return;
  }

  // 5. Inserir Mensagem do Cliente na tabela messages
  await db.from('messages').insert({
    account_id: ctx.accountId,
    conversation_id: conversationId,
    sender_type: 'contact',
    content_text: textContent,
    content_type: contentType,
    status: 'delivered',
  });

  // 6. Atualizar updated_at da conversa
  await db.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId);

  // 7. Agendar atendimento por IA com Debounce (agrupa mensagens em 4s)
  const { data: ownerProfile } = await db
    .from('profiles')
    .select('id')
    .eq('account_id', ctx.accountId)
    .limit(1)
    .maybeSingle();

  const configOwnerUserId = ownerProfile?.id || 'system';

  scheduleDebouncedAiReply({
    accountId: ctx.accountId,
    conversationId,
    contactId,
    configOwnerUserId,
  });
}
