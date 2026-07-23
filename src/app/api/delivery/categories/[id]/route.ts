import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'

// PATCH /api/delivery/categories/[id] — Atualizar categoria (admin+)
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

    const { name, description, emoji, position, is_active } = body

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }
    if (name !== undefined) updatePayload.name = name
    if (description !== undefined) updatePayload.description = description
    if (emoji !== undefined) updatePayload.emoji = emoji
    if (position !== undefined) updatePayload.position = position
    if (is_active !== undefined) updatePayload.is_active = is_active

    const { data: category, error } = await supabase
      .from('menu_categories')
      .update(updatePayload)
      .eq('id', id)
      .eq('account_id', accountId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ category })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// DELETE /api/delivery/categories/[id] — Deletar categoria (admin+)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { supabase, accountId } = await requireRole('admin')

    const { error } = await supabase
      .from('menu_categories')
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
