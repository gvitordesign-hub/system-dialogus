import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/orders — Listar pedidos da conta (com suporte a filtro por status)
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    await requireRole('agent')

    const { searchParams } = new URL(request.url)
    const statusFilter = searchParams.get('status')

    let query = supabase
      .from('orders')
      .select(`
        *,
        items:order_items(
          id,
          menu_item_id,
          quantity,
          unit_price_cents,
          notes,
          item:menu_items(name)
        )
      `)
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })

    if (statusFilter) {
      query = query.eq('status', statusFilter)
    }

    const { data: orders, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ orders: orders ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/orders — Criar pedido (usado pela IA Ana ou painel)
export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    await requireRole('agent')

    const body = await request.json().catch(() => null)
    if (!body || !body.customer_name || !body.customer_phone) {
      return NextResponse.json({ error: 'Nome e telefone do cliente são obrigatórios.' }, { status: 400 })
    }

    const {
      customer_name,
      customer_phone,
      delivery_address,
      delivery_fee_cents,
      total_cents,
      status,
      notes,
      ai_summary,
      items,
    } = body

    // 1. Cria o registro na tabela orders
    const { data: newOrder, error: orderError } = await supabase
      .from('orders')
      .insert({
        account_id: accountId,
        customer_name,
        customer_phone,
        delivery_address: delivery_address || null,
        delivery_fee_cents: delivery_fee_cents || 0,
        total_cents: total_cents || 0,
        status: status || 'pending',
        notes: notes || null,
        ai_summary: ai_summary || null,
      })
      .select()
      .single()

    if (orderError || !newOrder) {
      return NextResponse.json({ error: orderError?.message || 'Erro ao criar pedido.' }, { status: 500 })
    }

    // 2. Insere os itens do pedido se fornecidos
    if (Array.isArray(items) && items.length > 0) {
      const orderItemsToInsert = items.map((item: any) => ({
        order_id: newOrder.id,
        menu_item_id: item.menu_item_id || null,
        quantity: item.quantity || 1,
        unit_price_cents: item.unit_price_cents || 0,
        notes: item.notes || null,
      }))

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItemsToInsert)

      if (itemsError) {
        console.error('[orders route] Erro ao inserir order_items:', itemsError)

        // Rollback: remove the order since items failed
        await supabase.from('orders').delete().eq('id', newOrder.id)

        return NextResponse.json({ error: 'Erro ao inserir itens do pedido. Pedido cancelado.' }, { status: 500 })
      }
    }

    // 3. Registra evento de log de auditoria
    await supabase.from('order_events').insert({
      order_id: newOrder.id,
      event_type: 'created',
      description: `Pedido criado com status ${newOrder.status}`,
    })

    return NextResponse.json({ success: true, order: newOrder })
  } catch (err) {
    return toErrorResponse(err)
  }
}
