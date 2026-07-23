import { supabaseAdmin } from './admin-client'

export async function processOrderCommand(
  accountId: string,
  conversationId: string,
  contactId: string,
  configOwnerUserId: string
): Promise<{ created: boolean; orderId?: string }> {
  const db = supabaseAdmin()

  try {
    // Buscar últimas mensagens da conversa para extrair contexto
    const { data: messages } = await db
      .from('messages')
      .select('content_text, sender_type, created_at')
      .eq('conversation_id', conversationId)
      .eq('content_type', 'text')
      .order('created_at', { ascending: false })
      .limit(30)

    if (!messages || messages.length === 0) return { created: false }

    // Garante que o comando [[CREATE_ORDER]] foi emitido na última mensagem do bot
    const latestMessage = messages[0]?.content_text || ''
    if (!latestMessage.includes('[[CREATE_ORDER]]')) {
      return { created: false }
    }

    // Buscar taxa de entrega padrão
    const { data: account } = await db
      .from('accounts')
      .select('default_delivery_fee_cents, name')
      .eq('id', accountId)
      .maybeSingle()

    const deliveryFee = account?.default_delivery_fee_cents || 0

    // Criar pedido via RPC com itens vazios (o estabelecimento preenche/valida no Kanban depois)
    const { data: order, error } = await db.rpc('create_order', {
      p_account_id: accountId,
      p_contact_id: contactId,
      p_conversation_id: conversationId,
      p_items: JSON.stringify([]),
      p_delivery_address: '',
      p_delivery_neighborhood: '',
      p_delivery_fee_cents: deliveryFee,
      p_total_cents: 0,
      p_notes: 'Criado automaticamente via IA.',
    })

    if (error) {
      console.error('[order-commands] create_order RPC error:', error)
      return { created: false }
    }

    return { created: true, orderId: order?.id }
  } catch (err) {
    console.error('[order-commands] error:', err)
    return { created: false }
  }
}
