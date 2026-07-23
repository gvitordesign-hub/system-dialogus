import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/items — Listar todos os itens da conta
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    const { searchParams } = new URL(request.url)
    const categoryId = searchParams.get('category_id')

    let query = supabase
      .from('menu_items')
      .select('*')
      .eq('account_id', accountId)
      .order('position', { ascending: true })

    if (categoryId) {
      query = query.eq('category_id', categoryId)
    }

    const { data: items, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ items: items ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/items — Criar novo item de cardápio (admin+)
export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')

    const body = await request.json().catch(() => null)
    if (!body || !body.category_id || !body.name || body.price_cents === undefined) {
      return NextResponse.json({ error: 'Categoria, nome e preço são obrigatórios.' }, { status: 400 })
    }

    // --- VALIDAÇÃO DE LIMITE DE ITENS POR PLANO ---
    const { data: accData } = await supabase
      .from('accounts')
      .select('plan_id, plans(max_menu_items)')
      .eq('id', accountId)
      .single()

    const maxMenuItems = (accData as any)?.plans?.max_menu_items

    if (maxMenuItems !== null && maxMenuItems !== undefined) {
      const { count } = await supabase
        .from('menu_items')
        .select('*', { count: 'exact', head: true })
        .eq('account_id', accountId)

      if (count !== null && count >= maxMenuItems) {
        return NextResponse.json(
          { error: `Limite de itens do cardápio atingido no plano atual (${maxMenuItems} itens).` },
          { status: 400 }
        )
      }
    }

    const { category_id, name, description, price_cents, image, is_active, position } = body

    const { data: item, error } = await supabase
      .from('menu_items')
      .insert({
        account_id: accountId,
        category_id,
        name,
        description: description || null,
        price_cents: Number(price_cents) || 0,
        image: image || null,
        position: position ?? 0,
        is_active: is_active !== false,
      })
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
