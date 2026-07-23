import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/categories — Listar categorias da conta
export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    const { data: categories, error } = await supabase
      .from('menu_categories')
      .select('*')
      .eq('account_id', accountId)
      .order('position', { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ categories: categories ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/categories — Criar categoria (admin+)
export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')

    const body = await request.json().catch(() => null)
    if (!body || !body.name) {
      return NextResponse.json({ error: 'Nome da categoria é obrigatório.' }, { status: 400 })
    }

    const { name, description, emoji, position, is_active } = body

    const { data: category, error } = await supabase
      .from('menu_categories')
      .insert({
        account_id: accountId,
        name,
        description: description || null,
        emoji: emoji || '🍕',
        position: position ?? 0,
        is_active: is_active !== false,
      })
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
