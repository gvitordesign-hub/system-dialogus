import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

// GET /api/delivery/settings
// Retorna todas as configurações de delivery do estabelecimento
export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    // 1. Busca áreas de entrega
    const { data: areas, error: areasError } = await supabase
      .from('delivery_areas')
      .select('*')
      .eq('account_id', accountId)
      .order('name', { ascending: true })

    if (areasError) return NextResponse.json({ error: areasError.message }, { status: 500 })

    // 2. Busca horários de funcionamento
    const { data: hours, error: hoursError } = await supabase
      .from('business_hours')
      .select('*')
      .eq('account_id', accountId)
      .order('day_of_week', { ascending: true })

    if (hoursError) return NextResponse.json({ error: hoursError.message }, { status: 500 })

    // 3. Busca dados da conta/loja
    const { data: account, error: accountError } = await supabase
      .from('accounts')
      .select('id, name, business_phone, business_address, delivery_instructions, default_delivery_fee_cents')
      .eq('id', accountId)
      .single()

    if (accountError) return NextResponse.json({ error: accountError.message }, { status: 500 })

    // 4. Busca configurações do agente de IA
    const { data: agentConfig, error: agentError } = await supabase
      .from('agent_config')
      .select('id, agent_name, enabled, model_id')
      .eq('account_id', accountId)
      .maybeSingle()

    if (agentError) return NextResponse.json({ error: agentError.message }, { status: 500 })

    return NextResponse.json({
      delivery_areas: areas ?? [],
      business_hours: hours ?? [],
      account,
      agent_config: agentConfig ?? null,
    })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/delivery/settings
// Admin+ apenas. Processa ações de alteração de configurações.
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
      case 'add_area': {
        const { name, fee_cents, min_order_cents } = data
        if (!name) return NextResponse.json({ error: 'Nome do bairro/área é obrigatório.' }, { status: 400 })

        const { data: newArea, error } = await supabase
          .from('delivery_areas')
          .insert({
            account_id: accountId,
            name,
            fee_cents: fee_cents ?? 0,
            min_order_cents: min_order_cents ?? 0,
            is_active: true,
          })
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, area: newArea })
      }

      case 'update_area': {
        const { id, name, fee_cents, min_order_cents, is_active } = data
        if (!id || !name) return NextResponse.json({ error: 'ID e nome são obrigatórios.' }, { status: 400 })

        const { data: updatedArea, error } = await supabase
          .from('delivery_areas')
          .update({
            name,
            fee_cents,
            min_order_cents,
            is_active,
          })
          .eq('id', id)
          .eq('account_id', accountId)
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, area: updatedArea })
      }

      case 'delete_area': {
        const { id } = data
        if (!id) return NextResponse.json({ error: 'ID da área é obrigatório.' }, { status: 400 })

        const { error } = await supabase
          .from('delivery_areas')
          .delete()
          .eq('id', id)
          .eq('account_id', accountId)

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true })
      }

      case 'update_hours': {
        const { hours } = data
        if (!Array.isArray(hours)) return NextResponse.json({ error: 'Formato de horários inválido.' }, { status: 400 })

        // Processa cada dia da semana usando upsert
        const upsertPromises = hours.map((day: any) => {
          return supabase
            .from('business_hours')
            .upsert({
              account_id: accountId,
              day_of_week: day.day_of_week,
              open_time: day.open_time,
              close_time: day.close_time,
              is_closed: day.is_closed,
            }, {
              onConflict: 'account_id,day_of_week',
            })
        })

        const results = await Promise.all(upsertPromises)
        const failed = results.find((r) => r.error)
        if (failed) {
          return NextResponse.json({ error: failed.error?.message }, { status: 500 })
        }

        return NextResponse.json({ success: true })
      }

      case 'update_account': {
        const { name, business_phone, business_address, delivery_instructions, default_delivery_fee_cents } = data

        const { data: updatedAcc, error } = await supabase
          .from('accounts')
          .update({
            name,
            business_phone,
            business_address,
            delivery_instructions,
            default_delivery_fee_cents: default_delivery_fee_cents ?? 0,
            updated_at: new Date().toISOString(),
          })
          .eq('id', accountId)
          .select()
          .single()

        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, account: updatedAcc })
      }

      case 'update_agent_name': {
        const { agent_name, enabled, model_id } = data
        if (!agent_name) return NextResponse.json({ error: 'Nome do agente é obrigatório.' }, { status: 400 })

        // Verifica se já existe uma configuração
        const { data: existingConfig, error: getError } = await supabase
          .from('agent_config')
          .select('id')
          .eq('account_id', accountId)
          .maybeSingle()

        if (getError) return NextResponse.json({ error: getError.message }, { status: 500 })

        let result
        if (existingConfig) {
          const { data: updated, error } = await supabase
            .from('agent_config')
            .update({
              agent_name,
              enabled,
              model_id,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingConfig.id)
            .select()
            .single()

          if (error) return NextResponse.json({ error: error.message }, { status: 500 })
          result = updated
        } else {
          // Cria nova config
          const { data: inserted, error } = await supabase
            .from('agent_config')
            .insert({
              account_id: accountId,
              agent_name,
              enabled: enabled ?? false,
              model_id: model_id ?? 'openai/gpt-4o-mini',
              instructions: 'Você é um assistente de delivery.',
            })
            .select()
            .single()

          if (error) return NextResponse.json({ error: error.message }, { status: 500 })
          result = inserted
        }

        return NextResponse.json({ success: true, agent_config: result })
      }

      default:
        return NextResponse.json({ error: `Ação inválida: ${action}` }, { status: 400 })
    }
  } catch (err) {
    return toErrorResponse(err)
  }
}
