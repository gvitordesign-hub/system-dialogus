import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'

// PATCH /api/delivery/areas/[id] — Atualizar área de entrega (admin+)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await requireRole('admin')

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ error: 'Dados para atualização não informados.' }, { status: 400 })
    }

    const { name, fee_cents, min_order_cents, estimated_minutes, is_active } = body

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }
    if (name !== undefined) updatePayload.name = name
    if (fee_cents !== undefined) updatePayload.fee_cents = Number(fee_cents)
    if (min_order_cents !== undefined) updatePayload.min_order_cents = Number(min_order_cents)
    if (estimated_minutes !== undefined) updatePayload.estimated_minutes = Number(estimated_minutes)
    if (is_active !== undefined) updatePayload.is_active = is_active

    const { data: area, error } = await supabase
      .from('delivery_areas')
      .update(updatePayload)
      .eq('id', id)
      .eq('account_id', accountId)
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

// DELETE /api/delivery/areas/[id] — Deletar área de entrega (admin+)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await requireRole('admin')

    const { error } = await supabase
      .from('delivery_areas')
      .delete()
      .eq('id', id)
      .eq('account_id', accountId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return toErrorResponse(err)
  }
}
