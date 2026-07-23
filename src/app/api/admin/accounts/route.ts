import { NextResponse } from 'next/server'
import { checkSuperAdmin } from '@/lib/auth/admin-check'
import { createClient as createMockServerClient } from '@/lib/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  try {
    // 1. Authorization check
    const isAdmin = await checkSuperAdmin()
    if (!isAdmin) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 })
    }

    const body = await request.json()
    const { accountName, ownerEmail, ownerPassword, ownerName } = body

    if (!accountName || !ownerEmail) {
      return NextResponse.json({ error: 'Parâmetros obrigatórios ausentes.' }, { status: 400 })
    }

    const slug = accountName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60)

    const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY

    if (isMockMode) {
      // Simulation / mock mode response
      console.log('[Mock Mode] Provisioning client:', { accountName, ownerEmail, ownerName })
      const newAccountId = 'mock-acc-' + Math.random().toString(36).substring(2, 9)
      const newUserId = 'mock-usr-' + Math.random().toString(36).substring(2, 9)

      return NextResponse.json({
        success: true,
        message: 'Cliente provisionado com sucesso (Modo Simulado).',
        account: {
          id: newAccountId,
          name: accountName,
          owner_user_id: newUserId,
          slug: slug,
          created_at: new Date().toISOString()
        }
      })
    }

    // Real Supabase Mode
    const supabaseAdmin = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // 1. Create owner user in auth
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.createUser({
      email: ownerEmail,
      password: ownerPassword || 'SenhaPadrao123@',
      email_confirm: true,
      user_metadata: { full_name: ownerName || ownerEmail }
    })

    if (userError || !userData.user) {
      return NextResponse.json({ error: `Erro ao criar usuário: ${userError?.message}` }, { status: 500 })
    }

    // 2. Create client account
    const { data: accountData, error: accountError } = await supabaseAdmin
      .from('accounts')
      .insert({
        name: accountName,
        owner_user_id: userData.user.id,
        slug: slug
      })
      .select()
      .single()

    if (accountError) {
      return NextResponse.json({ error: `Erro ao criar conta: ${accountError.message}` }, { status: 500 })
    }

    // 3. Upsert owner profile
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert({
        user_id: userData.user.id,
        full_name: ownerName || ownerEmail,
        email: ownerEmail,
        account_id: accountData.id,
        account_role: 'owner',
        is_super_admin: false
      })

    if (profileError) {
      return NextResponse.json({ error: `Erro ao criar perfil de proprietário: ${profileError.message}` }, { status: 500 })
    }

    // 4. Criar agent_config padrão
    const { data: agentData, error: agentError } = await supabaseAdmin
      .from('agent_config')
      .insert({
        account_id: accountData.id,
        agent_name: 'Ana',
        enabled: false,
        model_id: 'meta-llama/llama-3-8b-instruct:free',
        instructions: ''
      })
      .select()
      .single()

    if (agentError) {
      return NextResponse.json({ error: `Erro ao criar agent_config: ${agentError.message}` }, { status: 500 })
    }

    // 5. Criar business_hours padrão (Seg-Sex: 18-23, Sab: 18-00, Dom: 18-22)
    const hoursToInsert = [
      { account_id: accountData.id, day_of_week: 0, open_time: '18:00:00', close_time: '22:00:00', is_closed: false },
      ...[1, 2, 3, 4, 5].map(day => ({
        account_id: accountData.id,
        day_of_week: day,
        open_time: '18:00:00',
        close_time: '23:00:00',
        is_closed: false
      })),
      { account_id: accountData.id, day_of_week: 6, open_time: '18:00:00', close_time: '00:00:00', is_closed: false }
    ]

    const { error: hoursError } = await supabaseAdmin
      .from('business_hours')
      .upsert(hoursToInsert)

    if (hoursError) {
      return NextResponse.json({ error: `Erro ao criar business_hours: ${hoursError.message}` }, { status: 500 })
    }

    // 6. Criar 1 delivery_area padrão
    const { data: areaData, error: areaError } = await supabaseAdmin
      .from('delivery_areas')
      .insert({
        account_id: accountData.id,
        name: 'Bairro Padrão',
        fee_cents: 0,
        min_order_cents: 0,
        is_active: true
      })
      .select()
      .single()

    if (areaError) {
      return NextResponse.json({ error: `Erro ao criar delivery_area: ${areaError.message}` }, { status: 500 })
    }

    // 7. Criar account_branding
    const { error: brandingError } = await supabaseAdmin
      .from('account_branding')
      .insert({
        account_id: accountData.id,
        brand_name: accountName,
        accent_theme: 'orange'
      })

    if (brandingError) {
      return NextResponse.json({ error: `Erro ao criar branding da conta: ${brandingError.message}` }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Cliente provisionado com sucesso.',
      account: accountData,
      user: userData.user,
      agent: agentData,
      hours: hoursToInsert.length,
      area: areaData,
    })

  } catch (error: any) {
    console.error('Error provisioning tenant account:', error)
    return NextResponse.json({ error: `Erro interno do servidor: ${error.message}` }, { status: 500 })
  }
}
