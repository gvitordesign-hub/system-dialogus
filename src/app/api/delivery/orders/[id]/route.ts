import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/orders/[id] — Detalhes completos do pedido
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await getCurrentAccount()

    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        *,
        items:order_items(
          id,
          menu_item_id,
          quantity,
          unit_price_cents,
          notes,
          item:menu_items(name, price_cents, image)
        ),
        events:order_events(*)
      `)
      .eq('id', id)
      .eq('account_id', accountId)
      .single()

    if (error || !order) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
    }

    return NextResponse.json({ order })
  } catch (err) {
    return toErrorResponse(err)
  }
}
