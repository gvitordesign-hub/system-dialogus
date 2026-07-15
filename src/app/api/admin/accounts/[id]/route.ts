import { NextResponse } from 'next/server'
import { checkSuperAdmin } from '@/lib/auth/admin-check'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

// Helper to initialize service role client
function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return createSupabaseClient(url, serviceKey)
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    // 1. Auth check
    const isAdmin = await checkSuperAdmin()
    if (!isAdmin) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 })
    }

    const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY

    if (isMockMode) {
      // Mock mode implementation
      return NextResponse.json({
        success: true,
        account: {
          id,
          name: 'GVitor Sistemas (Simulado)',
          slug: 'gvitor',
          status: 'active',
          plan_id: '4b18c650-705a-4467-bc1a-5b1234567890',
          trial_ends_at: null,
          stripe_customer_id: 'cus_mock123',
          stripe_subscription_id: 'sub_mock123',
          created_at: new Date().toISOString()
        },
        owner: {
          full_name: 'Vitor CRM',
          email: 'vitor@gvitor.com'
        },
        whatsapp_config: {
          status: 'connected',
          phone_number_id: '12345'
        },
        metrics: {
          contacts: 42,
          conversations: 12,
          messages: 135,
          members: 2
        },
        members: [
          { id: 'p1', full_name: 'Vitor CRM', email: 'vitor@gvitor.com', account_role: 'owner', created_at: new Date().toISOString() },
          { id: 'p2', full_name: 'Agente Auxiliar', email: 'agente@gvitor.com', account_role: 'agent', created_at: new Date().toISOString() }
        ]
      })
    }

    const supabaseAdmin = getSupabaseAdmin()

    // 2. Fetch Account
    const { data: account, error: accountError } = await supabaseAdmin
      .from('accounts')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (accountError || !account) {
      return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 })
    }

    // 3. Fetch Owner
    const { data: owner } = await supabaseAdmin
      .from('profiles')
      .select('full_name, email')
      .eq('account_id', id)
      .eq('account_role', 'owner')
      .maybeSingle()

    // 4. Fetch WhatsApp config
    const { data: whatsappConfig } = await supabaseAdmin
      .from('whatsapp_config')
      .select('status, phone_number_id')
      .eq('account_id', id)
      .maybeSingle()

    // 5. Fetch Members
    const { data: members } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, account_role, created_at')
      .eq('account_id', id)

    // 6. Aggregate metrics counts
    const [contactsCount, conversationsCount, messagesCount] = await Promise.all([
      supabaseAdmin.from('contacts').select('*', { count: 'exact', head: true }).eq('account_id', id),
      supabaseAdmin.from('conversations').select('*', { count: 'exact', head: true }).eq('account_id', id),
      supabaseAdmin.from('messages').select('*', { count: 'exact', head: true }).eq('account_id', id)
    ])

    return NextResponse.json({
      success: true,
      account,
      owner,
      whatsapp_config: whatsappConfig || { status: 'disconnected', phone_number_id: 'Nenhuma chave conectada' },
      metrics: {
        contacts: contactsCount.count ?? 0,
        conversations: conversationsCount.count ?? 0,
        messages: messagesCount.count ?? 0,
        members: members?.length ?? 0
      },
      members: members || []
    })

  } catch (err: any) {
    console.error('Error fetching admin account detail API:', err)
    return NextResponse.json({ error: `Erro interno: ${err.message}` }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    // 1. Auth check
    const isAdmin = await checkSuperAdmin()
    if (!isAdmin) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 })
    }

    const body = await request.json()
    const { name, slug, plan_id, status, trial_ends_at } = body

    // 2. Validate status if provided
    if (status && !['active', 'suspended', 'trialing', 'canceled'].includes(status)) {
      return NextResponse.json({ error: 'Status da assinatura inválido.' }, { status: 400 })
    }

    const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY

    if (isMockMode) {
      // Mock mode patch
      return NextResponse.json({
        success: true,
        message: 'Cliente atualizado com sucesso (Modo Simulado).',
        account: {
          id,
          name: name || 'GVitor Sistemas (Simulado)',
          slug: slug || 'gvitor',
          status: status || 'active',
          plan_id: plan_id || '4b18c650-705a-4467-bc1a-5b1234567890',
          trial_ends_at: trial_ends_at || null,
          updated_at: new Date().toISOString()
        }
      })
    }

    const supabaseAdmin = getSupabaseAdmin()

    // 3. Build update payload
    const updatePayload: any = {}
    if (name !== undefined) updatePayload.name = name
    if (slug !== undefined) updatePayload.slug = slug
    if (plan_id !== undefined) updatePayload.plan_id = plan_id
    if (status !== undefined) updatePayload.status = status
    if (trial_ends_at !== undefined) updatePayload.trial_ends_at = trial_ends_at

    updatePayload.updated_at = new Date().toISOString()

    const { data: updatedAccount, error: updateError } = await supabaseAdmin
      .from('accounts')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: `Erro ao atualizar conta: ${updateError.message}` }, { status: 500 })
    }

    // 4. Log to admin audit log if active/suspended status changed
    if (status) {
      try {
        await supabaseAdmin
          .from('admin_audit_log')
          .insert({
            action: 'update_account_status',
            target_id: id,
            details: `Status alterado para ${status}`
          })
      } catch {
        // Ignorar se a tabela de auditoria não existir
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Cliente atualizado com sucesso.',
      account: updatedAccount
    })

  } catch (err: any) {
    console.error('Error updating admin account API:', err)
    return NextResponse.json({ error: `Erro interno: ${err.message}` }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    // 1. Auth check
    const isAdmin = await checkSuperAdmin()
    if (!isAdmin) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 })
    }

    const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY

    if (isMockMode) {
      return NextResponse.json({
        success: true,
        message: 'Cliente cancelado com sucesso (Modo Simulado).'
      })
    }

    const supabaseAdmin = getSupabaseAdmin()

    // Soft delete: mudar status para 'canceled'
    const { error: deleteError } = await supabaseAdmin
      .from('accounts')
      .update({ status: 'canceled', updated_at: new Date().toISOString() })
      .eq('id', id)

    if (deleteError) {
      return NextResponse.json({ error: `Erro ao cancelar conta: ${deleteError.message}` }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Cliente cancelado com sucesso.'
    })

  } catch (err: any) {
    console.error('Error deleting admin account API:', err)
    return NextResponse.json({ error: `Erro interno: ${err.message}` }, { status: 500 })
  }
}
