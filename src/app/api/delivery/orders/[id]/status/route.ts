import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'

// PATCH /api/delivery/orders/[id]/status — Atualizar status do pedido (Kanban drag-and-drop ou status change)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await getCurrentAccount()

    const body = await request.json().catch(() => null)
    if (!body || !body.status) {
      return NextResponse.json({ error: 'Status é obrigatório.' }, { status: 400 })
    }

    const { status, notes } = body

    const validStatuses = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled']
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: `Status inválido: ${status}` }, { status: 400 })
    }

    // 1. Atualiza a tabela orders
    const { data: updatedOrder, error } = await supabase
      .from('orders')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('account_id', accountId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // 2. Registra o evento de mudança de status
    await supabase.from('order_events').insert({
      order_id: id,
      event_type: 'status_changed',
      description: notes || `Status alterado para ${status}`,
    })

    return NextResponse.json({ success: true, order: updatedOrder })
  } catch (err) {
    return toErrorResponse(err)
  }
}
