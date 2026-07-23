import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/hours — Listar horários comerciais da conta
export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    const { data: hours, error } = await supabase
      .from('business_hours')
      .select('*')
      .eq('account_id', accountId)
      .order('day_of_week', { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ hours: hours ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/hours — Salvar horários comerciais (bulk upsert, admin+)
export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')

    const body = await request.json().catch(() => null)
    if (!body || !Array.isArray(body.hours)) {
      return NextResponse.json({ error: 'Array de horários (hours) é obrigatório.' }, { status: 400 })
    }

    const payload = body.hours.map((h: any) => ({
      account_id: accountId,
      day_of_week: Number(h.day_of_week),
      open_time: h.open_time || '08:00:00',
      close_time: h.close_time || '22:00:00',
      is_open: h.is_open !== false,
    }))

    const { data: updatedHours, error } = await supabase
      .from('business_hours')
      .upsert(payload, { onConflict: 'account_id,day_of_week' })
      .select()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, hours: updatedHours })
  } catch (err) {
    return toErrorResponse(err)
  }
}
