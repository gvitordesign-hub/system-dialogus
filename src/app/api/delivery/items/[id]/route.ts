import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'

// PATCH /api/delivery/items/[id] — Atualizar item do cardápio (admin+)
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

    const { category_id, name, description, price_cents, image, is_active, position } = body

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }
    if (category_id !== undefined) updatePayload.category_id = category_id
    if (name !== undefined) updatePayload.name = name
    if (description !== undefined) updatePayload.description = description
    if (price_cents !== undefined) updatePayload.price_cents = Number(price_cents)
    if (image !== undefined) updatePayload.image = image
    if (is_active !== undefined) updatePayload.is_active = is_active
    if (position !== undefined) updatePayload.position = position

    const { data: item, error } = await supabase
      .from('menu_items')
      .update(updatePayload)
      .eq('id', id)
      .eq('account_id', accountId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ item })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// DELETE /api/delivery/items/[id] — Deletar item do cardápio (admin+)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await requireRole('admin')

    const { error } = await supabase
      .from('menu_items')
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
