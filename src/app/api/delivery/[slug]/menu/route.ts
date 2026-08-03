import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/ai/admin-client'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params

    if (!slug) {
      return NextResponse.json({ error: 'Slug do estabelecimento é obrigatório.' }, { status: 400 })
    }

    const supabase = supabaseAdmin()

    // 1. Busca a conta pelo slug
    const { data: account, error: accError } = await supabase
      .from('accounts')
      .select('id, name, slug, business_phone, business_address, delivery_instructions, default_delivery_fee_cents')
      .eq('slug', slug)
      .maybeSingle()

    if (accError || !account) {
      return NextResponse.json({ error: 'Estabelecimento não encontrado.' }, { status: 404 })
    }

    // 2. Busca categorias ativas com itens ativos
    const { data: categories } = await supabase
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

    // 3. Busca áreas de entrega ativas
    const { data: areas } = await supabase
      .from('delivery_areas')
      .select('name, fee_cents, min_order_cents, estimated_minutes')
      .eq('account_id', account.id)
      .eq('is_active', true)

    // 4. Busca horários comerciais
    const { data: hours } = await supabase
      .from('business_hours')
      .select('day_of_week, open_time, close_time, is_open')
      .eq('account_id', account.id)
      .order('day_of_week')

    // Formata o cardápio
    const formattedCategories = (categories ?? []).map((cat: any) => {
      const items = (cat.menu_items ?? [])
        .filter((item: any) => item.is_active !== false && item.is_available !== false)
        .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
        .map((item: any) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price_cents,
          priceFormatted: `R$ ${(item.price_cents / 100).toFixed(2).replace('.', ',')}`,
        }))

      return {
        id: cat.id,
        name: cat.name,
        emoji: cat.emoji || '🍕',
        items,
      }
    })

    // Formata áreas de entrega
    const formattedAreas = (areas ?? []).map((a: any) => ({
      name: a.name,
      fee: a.fee_cents,
      minOrder: a.min_order_cents,
      estimatedMinutes: a.estimated_minutes,
    }))

    // Formata horários
    const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']
    const hoursFormatted = (hours ?? [])
      .map((h: any) =>
        h.is_open === false
          ? `${days[h.day_of_week]}: Fechado`
          : `${days[h.day_of_week]} ${(h.open_time || '').slice(0, 5)}-${(h.close_time || '').slice(0, 5)}`
      )
      .join(', ') || 'Seg-Sab 18:00-23:00, Dom 18:00-22:00'

    // Verifica se está aberto no momento
    const now = new Date()
    const currentDay = now.getDay()
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`

    const todayHours = (hours ?? []).find((h: any) => h.day_of_week === currentDay)
    let isOpen = true
    if (todayHours) {
      if (todayHours.is_open === false) {
        isOpen = false
      } else if (todayHours.open_time && todayHours.close_time) {
        isOpen = currentTimeStr >= todayHours.open_time && currentTimeStr <= todayHours.close_time
      }
    }

    return NextResponse.json(
      {
        establishment: account.name,
        categories: formattedCategories,
        deliveryAreas: formattedAreas,
        businessHours: hoursFormatted,
        isOpen,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    )
  } catch (err: any) {
    console.error('[menu route] Error fetching menu:', err)
    return NextResponse.json({ error: 'Erro interno no servidor.' }, { status: 500 })
  }
}
