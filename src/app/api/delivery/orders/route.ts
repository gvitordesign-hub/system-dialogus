import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/orders
// Retorna a lista de pedidos do estabelecimento, filtrada por status e/ou data
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const date = searchParams.get('date')

    let query = supabase
      .from('orders')
      .select(`
        *,
        contact:contacts(id, name, phone, avatar_url),
        items:order_items(*)
      `)
      .eq('account_id', accountId)

    // Filtro por Status
    if (status) {
      query = query.eq('status', status)
    } else {
      // Se não informado, por padrão retorna todos exceto os cancelados
      query = query.neq('status', 'cancelled')
    }

    // Filtro por Data
    if (date === 'today') {
      const todayStr = new Date().toISOString().split('T')[0]
      query = query.gte('created_at', `${todayStr}T00:00:00.000Z`)
    } else if (date === '24h') {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      query = query.gte('created_at', yesterday)
    } else if (date && date !== 'all') {
      // date no formato YYYY-MM-DD
      query = query
        .gte('created_at', `${date}T00:00:00.000Z`)
        .lte('created_at', `${date}T23:59:59.999Z`)
    }

    // Ordenação
    const { data: orders, error } = await query.order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ orders: orders ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}
