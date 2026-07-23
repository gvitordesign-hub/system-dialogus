import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/areas — Listar áreas de entrega da conta
export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    const { data: areas, error } = await supabase
      .from('delivery_areas')
      .select('*')
      .eq('account_id', accountId)
      .order('fee_cents', { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ areas: areas ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/areas — Criar nova área de entrega (admin+)
export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')

    const body = await request.json().catch(() => null)
    if (!body || !body.name || body.fee_cents === undefined) {
      return NextResponse.json({ error: 'Nome e taxa de entrega são obrigatórios.' }, { status: 400 })
    }

    const { name, fee_cents, min_order_cents, estimated_minutes, is_active } = body

    const { data: area, error } = await supabase
      .from('delivery_areas')
      .insert({
        account_id: accountId,
        name,
        fee_cents: Number(fee_cents) || 0,
        min_order_cents: Number(min_order_cents) || 0,
        estimated_minutes: Number(estimated_minutes) || 30,
        is_active: is_active !== false,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ area })
  } catch (err) {
    return toErrorResponse(err)
  }
}
