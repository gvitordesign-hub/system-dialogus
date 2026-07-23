import { supabaseAdmin } from './admin-client'

export interface CreateOrderParams {
  accountId: string
  customerName: string
  customerPhone: string
  items: Array<{ name: string; quantity: number; priceCents: number; menuItemId?: string }>
  deliveryAddress?: string
  deliveryFeeCents?: number
  notes?: string
  aiSummary?: string
}

export async function createOrder(params: CreateOrderParams): Promise<{ orderId: string; summary: string }> {
  const db = supabaseAdmin()

  const deliveryFee = params.deliveryFeeCents || 0
  const itemsTotalCents = (params.items || []).reduce(
    (acc, item) => acc + (item.quantity || 1) * (item.priceCents || 0),
    0
  )
  const totalCents = itemsTotalCents + deliveryFee

  // 1. Inserir na tabela orders
  const { data: order, error: orderError } = await db
    .from('orders')
    .insert({
      account_id: params.accountId,
      customer_name: params.customerName || 'Cliente',
      customer_phone: params.customerPhone || '',
      delivery_address: params.deliveryAddress || null,
      delivery_fee_cents: deliveryFee,
      total_cents: totalCents,
      status: 'pending',
      notes: params.notes || null,
      ai_summary: params.aiSummary || null,
    })
    .select()
    .single()

  if (orderError || !order) {
    throw new Error(`Erro ao salvar pedido no banco: ${orderError?.message || 'Falha ao registrar'}`)
  }

  // 2. Inserir na tabela order_items
  if (params.items && params.items.length > 0) {
    const orderItemsToInsert = params.items.map((item) => ({
      order_id: order.id,
      menu_item_id: item.menuItemId || null,
      quantity: item.quantity || 1,
      unit_price_cents: item.priceCents || 0,
      notes: item.name || null,
    }))

    const { error: itemsError } = await db.from('order_items').insert(orderItemsToInsert)
    if (itemsError) {
      console.error('[delivery-commands] Erro ao inserir order_items:', itemsError)
    }
  }

  // 3. Criar evento de log de auditoria
  await db.from('order_events').insert({
    order_id: order.id,
    event_type: 'created_via_ai',
    description: 'Pedido criado automaticamente pela atendente virtual Ana (WhatsApp)',
  })

  // 4. Formatar resumo legível
  const itemsFormatted = (params.items || [])
    .map(
      (i) => `• ${i.quantity}x ${i.name} — R$ ${((i.quantity * i.priceCents) / 100).toFixed(2).replace('.', ',')}`
    )
    .join('\n')

  const summary = `✅ *Pedido #${order.id.slice(0, 8)} Confirmado!*\n\n${itemsFormatted}\n• Taxa de entrega: R$ ${(deliveryFee / 100).toFixed(2).replace('.', ',')}\n*Total: R$ ${(totalCents / 100).toFixed(2).replace('.', ',')}*\n\n📍 *Endereço:* ${params.deliveryAddress || 'Retirada'}`

  return { orderId: order.id, summary }
}

/**
 * Parser para extrair blocos [CREATE_ORDER]...[/CREATE_ORDER] da resposta da IA.
 */
export async function parseAndExecuteOrderCommands(
  responseText: string,
  accountId: string,
  contactPhone: string
): Promise<{ textWithoutTags: string; orderCreated: boolean; summary?: string }> {
  // Regex para capturar o bloco [CREATE_ORDER] ... [/CREATE_ORDER]
  const tagRegex = /\[CREATE_ORDER\]([\s\S]*?)\[\/CREATE_ORDER\]/i
  const match = responseText.match(tagRegex)

  if (!match) {
    // Também checa marcação simples [[CREATE_ORDER]]
    if (responseText.includes('[[CREATE_ORDER]]')) {
      const cleanText = responseText.replace(/\[\[CREATE_ORDER\]\]/g, '').trim()
      return { textWithoutTags: cleanText, orderCreated: false }
    }
    return { textWithoutTags: responseText, orderCreated: false }
  }

  const blockContent = match[1]
  const lines = blockContent.split('\n')

  let customerName = 'Cliente'
  let customerPhone = contactPhone || ''
  let deliveryAddress = ''
  let deliveryFeeCents = 0
  let notes = ''
  const items: Array<{ name: string; quantity: number; priceCents: number }> = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const colonIndex = trimmed.indexOf(':')
    if (colonIndex === -1) continue

    const key = trimmed.slice(0, colonIndex).trim().toLowerCase()
    const value = trimmed.slice(colonIndex + 1).trim()

    if (key.includes('nome')) customerName = value
    else if (key.includes('telefone') && value) customerPhone = value
    else if (key.includes('endereço') || key.includes('endereco')) deliveryAddress = value
    else if (key.includes('taxa')) deliveryFeeCents = parseInt(value.replace(/\D/g, ''), 10) || 0
    else if (key.includes('observação') || key.includes('observacao') || key.includes('obs')) notes = value
    else if (key.includes('item') || key.includes('itens')) {
      // Exemplo: "Calabresa Média x1 (3500), Coca-Cola 2L x2 (1000)"
      const rawItems = value.split(',')
      for (const rawItem of rawItems) {
        const itemMatch = rawItem.trim().match(/(.+?)\s+x(\d+)(?:\s*\((\d+)\))?/i)
        if (itemMatch) {
          items.push({
            name: itemMatch[1].trim(),
            quantity: parseInt(itemMatch[2], 10) || 1,
            priceCents: parseInt(itemMatch[3] || '0', 10),
          })
        } else if (rawItem.trim()) {
          items.push({
            name: rawItem.trim(),
            quantity: 1,
            priceCents: 0,
          })
        }
      }
    }
  }

  // Remove a tag do texto final
  const textWithoutTags = responseText.replace(tagRegex, '').trim()

  try {
    const result = await createOrder({
      accountId,
      customerName,
      customerPhone,
      items,
      deliveryAddress,
      deliveryFeeCents,
      notes,
    })

    return {
      textWithoutTags: `${textWithoutTags}\n\n${result.summary}`,
      orderCreated: true,
      summary: result.summary,
    }
  } catch (err: any) {
    console.error('[delivery-commands] Erro ao criar pedido via parser:', err)
    return { textWithoutTags, orderCreated: false }
  }
}
