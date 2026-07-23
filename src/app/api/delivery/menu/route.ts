import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/menu
// Retorna o cardápio completo da conta: categorias com seus respectivos itens
export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    // Busca categorias ordenadas por posição
    const { data: categories, error: catError } = await supabase
      .from('menu_categories')
      .select(`
        id,
        account_id,
        name,
        description,
        position,
        is_active,
        created_at,
        updated_at,
        items:menu_items(*)
      `)
      .eq('account_id', accountId)
      .order('position', { ascending: true })

    if (catError) {
      return NextResponse.json({ error: catError.message }, { status: 500 })
    }

    // Ordena os itens de cada categoria localmente ou garante a ordenação
    const formattedCategories = (categories ?? []).map((cat: any) => {
      const items = cat.items ?? []
      items.sort((a: any, b: any) => a.position - b.position)
      return {
        ...cat,
        items,
      }
    })

    return NextResponse.json({ categories: formattedCategories })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/menu
// Admin+ apenas. Processa ações de alteração do cardápio.
export async function POST(request: Request) {
  try {
    const ctx = await requireRole('admin')
    const { supabase, accountId } = ctx

    const body = await request.json().catch(() => null)
    if (!body || !body.action || !body.data) {
      return NextResponse.json({ error: 'Parâmetros action ou data ausentes.' }, { status: 400 })
    }

    const { action, data } = body

    switch (action) {
      case 'add_category': {
        const { name, description, position } = data
        if (!name) return NextResponse.json({ error: 'Nome da categoria é obrigatório.' }, { status: 400 })

        const { data: newCat, error } = await supabase
          .from('menu_categories')
          .insert({
            account_id: accountId,
            name,
            description,
            position: position ?? 0,
            is_active: true,
          })
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, category: newCat })
      }

      case 'update_category': {
        const { id, name, description, position, is_active } = data
        if (!id) return NextResponse.json({ error: 'ID da categoria é obrigatório.' }, { status: 400 })

        const { data: updatedCat, error } = await supabase
          .from('menu_categories')
          .update({
            name,
            description,
            position,
            is_active,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id)
          .eq('account_id', accountId)
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, category: updatedCat })
      }

      case 'delete_category': {
        const { id } = data
        if (!id) return NextResponse.json({ error: 'ID da categoria é obrigatório.' }, { status: 400 })

        const { error } = await supabase
          .from('menu_categories')
          .delete()
          .eq('id', id)
          .eq('account_id', accountId)

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true })
      }

      case 'add_item': {
        const { category_id, name, description, price_cents, ingredients, image_url, is_available, position } = data
        if (!category_id || !name || price_cents === undefined) {
          return NextResponse.json({ error: 'Categoria, nome e preço são obrigatórios.' }, { status: 400 })
        }

        // --- VALIDAÇÃO DE LIMITE POR PLANO (plans.max_menu_items) ---
        // 1. Busca o plano da conta
        const { data: accData, error: accError } = await supabase
          .from('accounts')
          .select('plan_id, plans(max_menu_items)')
          .eq('id', accountId)
          .single()

        if (accError) return NextResponse.json({ error: 'Erro ao verificar plano da conta.' }, { status: 500 })
        
        const maxMenuItems = (accData as any)?.plans?.max_menu_items

        if (maxMenuItems !== null && maxMenuItems !== undefined) {
          // 2. Conta os itens existentes da conta
          const { count, error: countError } = await supabase
            .from('menu_items')
            .select('*', { count: 'exact', head: true })
            .eq('account_id', accountId)

          if (countError) return NextResponse.json({ error: 'Erro ao contar itens do cardápio.' }, { status: 500 })

          if (count !== null && count >= maxMenuItems) {
            return NextResponse.json({
              error: `Limite de itens do cardápio atingido para o plano atual (${maxMenuItems} itens).`
            }, { status: 400 })
          }
        }

        const { data: newItem, error } = await supabase
          .from('menu_items')
          .insert({
            account_id: accountId,
            category_id,
            name,
            description,
            price_cents,
            ingredients,
            image_url,
            is_available: is_available !== false,
            position: position ?? 0,
          })
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, item: newItem })
      }

      case 'update_item': {
        const { id, category_id, name, description, price_cents, ingredients, image_url, is_available, position } = data
        if (!id) return NextResponse.json({ error: 'ID do item é obrigatório.' }, { status: 400 })

        const { data: updatedItem, error } = await supabase
          .from('menu_items')
          .update({
            category_id,
            name,
            description,
            price_cents,
            ingredients,
            image_url,
            is_available,
            position,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id)
          .eq('account_id', accountId)
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, item: updatedItem })
      }

      case 'delete_item': {
        const { id } = data
        if (!id) return NextResponse.json({ error: 'ID do item é obrigatório.' }, { status: 400 })

        const { error } = await supabase
          .from('menu_items')
          .delete()
          .eq('id', id)
          .eq('account_id', accountId)

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true })
      }

      case 'toggle_availability': {
        const { id, is_available } = data
        if (!id || is_available === undefined) {
          return NextResponse.json({ error: 'ID e disponibilidade são obrigatórios.' }, { status: 400 })
        }

        const { data: updatedItem, error } = await supabase
          .from('menu_items')
          .update({
            is_available,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id)
          .eq('account_id', accountId)
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, item: updatedItem })
      }

      default:
        return NextResponse.json({ error: `Ação inválida: ${action}` }, { status: 400 })
    }
  } catch (err) {
    return toErrorResponse(err)
  }
}

// DELETE /api/delivery/menu
// Admin+ apenas. Processa deleções diretas.
export async function DELETE(request: Request) {
  try {
    const ctx = await requireRole('admin')
    const { supabase, accountId } = ctx

    const body = await request.json().catch(() => null)
    if (!body || !body.type || !body.id) {
      return NextResponse.json({ error: 'Parâmetros type e id são obrigatórios.' }, { status: 400 })
    }

    const { type, id } = body

    if (type === 'category') {
      const { error } = await supabase
        .from('menu_categories')
        .delete()
        .eq('id', id)
        .eq('account_id', accountId)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true })
    } else if (type === 'item') {
      const { error } = await supabase
        .from('menu_items')
        .delete()
        .eq('id', id)
        .eq('account_id', accountId)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true })
    } else {
      return NextResponse.json({ error: 'Tipo inválido. Deve ser category ou item.' }, { status: 400 })
    }
  } catch (err) {
    return toErrorResponse(err)
  }
}
