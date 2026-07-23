import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/ai/admin-client'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ accountSlug: string }> }
) {
  try {
    const { accountSlug } = await params

    if (!accountSlug) {
      return NextResponse.json({ error: 'Slug do estabelecimento é obrigatório.' }, { status: 400 })
    }

    const supabase = supabaseAdmin()

    // 1. Busca a conta pelo slug
    const { data: account, error: accError } = await supabase
      .from('accounts')
      .select('id, name, slug, business_phone, business_address, delivery_instructions, default_delivery_fee_cents')
      .eq('slug', accountSlug)
      .maybeSingle()

    if (accError || !account) {
      return NextResponse.json({ error: 'Estabelecimento não encontrado.' }, { status: 404 })
    }

    // 2. Busca categorias ativas com itens ativos
    const { data: categories, error: catError } = await supabase
      .from('menu_categories')
      .select(`
        id,
        name,
        description,
        emoji,
        position,
        menu_items:menu_items(*)
      `)
      .eq('account_id', account.id)
      .eq('is_active', true)
      .order('position', { ascending: true })

    if (catError) {
      return NextResponse.json({ error: catError.message }, { status: 500 })
    }

    // Formata e filtra apenas itens ativos/disponíveis
    const formattedCategories = (categories ?? []).map((cat: any) => {
      const items = (cat.menu_items ?? [])
        .filter((item: any) => item.is_active !== false && item.is_available !== false)
        .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
        .map((item: any) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price_cents: item.price_cents,
          image: item.image || item.image_url || null,
          position: item.position,
        }))

      return {
        id: cat.id,
        name: cat.name,
        description: cat.description,
        emoji: cat.emoji || '🍕',
        position: cat.position,
        items,
      }
    })

    return NextResponse.json(
      {
        account: {
          id: account.id,
          name: account.name,
          slug: account.slug,
          phone: account.business_phone,
          address: account.business_address,
          delivery_instructions: account.delivery_instructions,
          default_delivery_fee_cents: account.default_delivery_fee_cents,
        },
        categories: formattedCategories,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    )
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Erro interno no servidor.' }, { status: 500 })
  }
}
