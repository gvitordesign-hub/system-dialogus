import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { THEME_IDS } from '@/lib/themes'

export async function GET() {
  try {
    const isMockMode = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('mock')

    if (isMockMode) {
      return NextResponse.json({
        success: true,
        branding: {
          account_id: 'a1',
          brand_name: 'GVitor Sistemas',
          accent_theme: 'violet',
          logo_url: null
        }
      })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile || !profile.account_id) {
      return NextResponse.json({ error: 'Usuário sem conta vinculada.' }, { status: 400 })
    }

    const { data: branding, error } = await supabase
      .from('account_branding')
      .select('*')
      .eq('account_id', profile.account_id)
      .maybeSingle()

    return NextResponse.json({
      success: true,
      branding: branding || null
    })

  } catch (err: any) {
    console.error('Error in GET /api/account/branding:', err)
    return NextResponse.json({ error: `Erro interno: ${err.message}` }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const isMockMode = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('mock')

    const body = await request.json()
    const { brand_name, accent_theme, logo_url } = body

    // Validate theme if provided
    if (accent_theme && !THEME_IDS.includes(accent_theme)) {
      return NextResponse.json({ error: `Tema de destaque inválido. Opções: ${THEME_IDS.join(', ')}` }, { status: 400 })
    }

    if (isMockMode) {
      return NextResponse.json({
        success: true,
        message: 'Branding atualizado com sucesso (Modo Simulado).',
        branding: {
          account_id: 'a1',
          brand_name: brand_name || 'GVitor Sistemas',
          accent_theme: accent_theme || 'violet',
          logo_url: logo_url || null
        }
      })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_id, account_role')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!profile || !profile.account_id) {
      return NextResponse.json({ error: 'Usuário sem conta vinculada.' }, { status: 400 })
    }

    // Role check: only owner or admin can update branding
    if (profile.account_role !== 'owner' && profile.account_role !== 'admin') {
      return NextResponse.json({ error: 'Acesso negado. Apenas administradores podem alterar as marcas.' }, { status: 403 })
    }

    // Fallback brand_name if empty
    let finalBrandName = brand_name
    if (!finalBrandName || !finalBrandName.trim()) {
      const { data: account } = await supabase
        .from('accounts')
        .select('name')
        .eq('id', profile.account_id)
        .maybeSingle()
      finalBrandName = account?.name || 'dialogu.'
    }

    const updatePayload: any = {
      account_id: profile.account_id,
      brand_name: finalBrandName,
      updated_at: new Date().toISOString()
    }
    if (accent_theme !== undefined) updatePayload.accent_theme = accent_theme
    if (logo_url !== undefined) updatePayload.logo_url = logo_url

    const { data: updatedBranding, error: upsertError } = await supabase
      .from('account_branding')
      .upsert(updatePayload)
      .select()
      .single()

    if (upsertError) {
      return NextResponse.json({ error: `Erro ao salvar configurações de marca: ${upsertError.message}` }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Marca configurada com sucesso.',
      branding: updatedBranding
    })

  } catch (err: any) {
    console.error('Error in PATCH /api/account/branding:', err)
    return NextResponse.json({ error: `Erro interno: ${err.message}` }, { status: 500 })
  }
}
