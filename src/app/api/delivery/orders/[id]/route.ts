import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'
import { engineSendText } from '@/lib/automations/meta-send'

// GET /api/delivery/orders/[id]
// Retorna os detalhes de um pedido específico com contato, itens e histórico de eventos
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await getCurrentAccount()

    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        *,
        contact:contacts(*),
        items:order_items(*),
        events:order_events(*)
      `)
      .eq('id', id)
      .eq('account_id', accountId)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (order && order.events) {
      order.events.sort(
        (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
    }

    return NextResponse.json({ order })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// PATCH /api/delivery/orders/[id]
// Admin+ apenas. Atualiza o status e/ou dados de um pedido e gera eventos
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const ctx = await requireRole('admin')
    const { supabase, accountId, userId } = ctx

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ error: 'Corpo da requisição inválido.' }, { status: 400 })
    }

    const { status, notes, delivery_address, delivery_neighborhood } = body

    // 1. Busca pedido atual com nome do contato e da conta
    const { data: currentOrder, error: fetchErr } = await supabase
      .from('orders')
      .select(`
        status, 
        contact_id, 
        conversation_id, 
        total_cents,
        contact:contacts(name),
        account:accounts(name)
      `)
      .eq('id', id)
      .eq('account_id', accountId)
      .single()

    if (fetchErr || !currentOrder) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
    }

    const currentStatus = currentOrder.status
    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString()
    }

    if (notes !== undefined) updateData.notes = notes
    if (delivery_address !== undefined) updateData.delivery_address = delivery_address
    if (delivery_neighborhood !== undefined) updateData.delivery_neighborhood = delivery_neighborhood

    const statusChanged = status !== undefined && status !== currentStatus

    // 2. Se o status mudou, valida transição
    if (statusChanged) {
      const allowedTransitions: Record<string, string[]> = {
        new: ['confirmed', 'cancelled'],
        confirmed: ['preparing', 'cancelled'],
        preparing: ['out_for_delivery', 'cancelled'],
        out_for_delivery: ['delivered', 'cancelled'],
        delivered: [],
        cancelled: [],
      }

      const allowed = allowedTransitions[currentStatus]?.includes(status)
      if (!allowed) {
        return NextResponse.json({
          error: `Transição de status inválida de '${currentStatus}' para '${status}'.`
        }, { status: 400 })
      }

      updateData.status = status
    }

    // 3. Executa atualização do pedido
    const { data: updatedOrder, error: updateErr } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', id)
      .eq('account_id', accountId)
      .select()
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    // 4. Se o status mudou, cria evento e dispara WhatsApp
    if (statusChanged) {
      let eventDesc = ''
      switch (status) {
        case 'confirmed':
          eventDesc = 'Pedido confirmado pela loja.'
          break
        case 'preparing':
          eventDesc = 'Preparo do pedido iniciado.'
          break
        case 'out_for_delivery':
          eventDesc = 'Pedido saiu para entrega.'
          break
        case 'delivered':
          eventDesc = 'Pedido entregue com sucesso.'
          break
        case 'cancelled':
          eventDesc = 'Pedido cancelado.'
          break
      }

      // Insere evento no histórico
      await supabase.from('order_events').insert({
        order_id: id,
        event_type: 'status_change',
        description: eventDesc,
        metadata: {
          from: currentStatus,
          to: status,
          user_id: userId
        }
      })

      // Se tiver canal de comunicação e contato vinculado, notifica o cliente no WhatsApp
      if (currentOrder.contact_id) {
        let conversationId = currentOrder.conversation_id

        // Se não tiver conversationId, tenta resolver a última ativa
        if (!conversationId) {
          const { data: conv } = await supabase
            .from('conversations')
            .select('id')
            .eq('contact_id', currentOrder.contact_id)
            .eq('account_id', accountId)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

          if (conv) {
            conversationId = conv.id
          }
        }

        if (conversationId) {
          const contactName = (currentOrder.contact as any)?.name || 'Cliente'
          const establishmentName = (currentOrder.account as any)?.name || 'Estabelecimento'

          let notificationText = ''
          if (status === 'confirmed') {
            notificationText = `Olá ${contactName}! Seu pedido foi confirmado pelo ${establishmentName} e já está sendo preparado! 🍕`
          } else if (status === 'delivered') {
            notificationText = `Olá ${contactName}! Seu pedido foi entregue! Obrigado pela preferência! 😊`
          }

          if (notificationText) {
            try {
              await engineSendText({
                accountId,
                userId,
                conversationId,
                contactId: currentOrder.contact_id,
                text: notificationText
              })
            } catch (wsErr) {
              console.error('[PATCH Order] Falha ao enviar notificação de WhatsApp:', wsErr)
              // Não falha a requisição HTTP inteira por falha no WhatsApp
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true, order: updatedOrder })
  } catch (err) {
    return toErrorResponse(err)
  }
}
