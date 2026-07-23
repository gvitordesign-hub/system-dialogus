import React from 'react'
import { redirect } from 'next/navigation'
import { checkSuperAdmin } from '@/lib/auth/admin-check'
import { createClient } from '@/lib/supabase/server'
import { AccountDetailClient } from './account-detail-client'

interface AdminAccountDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function AdminAccountDetailPage({ params }: AdminAccountDetailPageProps) {
  const { id } = await params
  
  // 1. Authorization check
  const isAdmin = await checkSuperAdmin()
  if (!isAdmin) {
    redirect('/dashboard')
  }

  const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabase = await createClient()

  let account = null
  let owner = null
  let whatsappConfig = { status: 'disconnected', phone_number_id: 'Nenhuma chave conectada' }
  let metrics = { contacts: 0, conversations: 0, messages: 0, members: 0 }
  let membersList: any[] = []
  let plans: any[] = []

  if (isMockMode) {
    // Simulated Mock Data
    account = {
      id,
      name: 'GVitor Sistemas (Simulado)',
      slug: 'gvitor',
      status: 'active',
      plan_id: '4b18c650-705a-4467-bc1a-5b1234567890',
      trial_ends_at: null,
      stripe_customer_id: 'cus_mock123',
      stripe_subscription_id: 'sub_mock123',
      created_at: new Date().toISOString()
    }
    owner = {
      full_name: 'Vitor CRM',
      email: 'vitor@gvitor.com'
    }
    whatsappConfig = {
      status: 'connected',
      phone_number_id: '12345'
    }
    metrics = {
      contacts: 42,
      conversations: 12,
      messages: 135,
      members: 2
    }
    membersList = [
      { id: 'p1', full_name: 'Vitor CRM', email: 'vitor@gvitor.com', account_role: 'owner', created_at: new Date().toISOString() },
      { id: 'p2', full_name: 'Agente Auxiliar', email: 'agente@gvitor.com', account_role: 'agent', created_at: new Date().toISOString() }
    ]
    plans = [
      { id: '4b18c650-705a-4467-bc1a-5b1234567890', name: 'Starter', slug: 'starter', price_cents: 4900, currency: 'BRL', billing_interval: 'monthly', max_contacts: 500, max_team_members: 3, max_messages_month: 5000, features: ['inbox', 'contacts', 'pipelines'], is_active: true, position: 1 },
      { id: '5c29d760-816b-5578-cd2b-6b2345678901', name: 'Pro', slug: 'pro', price_cents: 14900, currency: 'BRL', billing_interval: 'monthly', max_contacts: 5000, max_team_members: 10, max_messages_month: 50000, features: ['inbox', 'contacts', 'pipelines', 'ai_agent', 'broadcasts', 'flows'], is_active: true, position: 2 },
      { id: '6d3ae870-927c-6689-de3c-7c3456789012', name: 'Enterprise', slug: 'enterprise', price_cents: 29900, currency: 'BRL', billing_interval: 'monthly', max_contacts: 999999, max_team_members: 99, max_messages_month: 9999999, features: ['inbox', 'contacts', 'pipelines', 'ai_agent', 'broadcasts', 'flows', 'whitelabel'], is_active: true, position: 3 }
    ]
  } else {
    // Real Supabase queries
    const { data: plansData } = await supabase.from('plans').select('*').order('position', { ascending: true })
    plans = plansData || []

    const { data: accountData } = await supabase
      .from('accounts')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (!accountData) {
      redirect('/admin/accounts')
    }

    account = accountData

    const { data: ownerData } = await supabase
      .from('profiles')
      .select('full_name, email')
      .eq('account_id', id)
      .eq('account_role', 'owner')
      .maybeSingle()
    owner = ownerData

    const { data: configData } = await supabase
      .from('whatsapp_config')
      .select('status, phone_number_id')
      .eq('account_id', id)
      .maybeSingle()
    if (configData) {
      whatsappConfig = configData
    }

    const { data: members } = await supabase
      .from('profiles')
      .select('id, full_name, email, account_role, created_at')
      .eq('account_id', id)
    membersList = members || []

    const [contactsCount, conversationsCount, messagesCount] = await Promise.all([
      supabase.from('contacts').select('*', { count: 'exact', head: true }).eq('account_id', id),
      supabase.from('conversations').select('*', { count: 'exact', head: true }).eq('account_id', id),
      supabase.from('messages').select('*', { count: 'exact', head: true }).eq('account_id', id)
    ])

    metrics = {
      contacts: contactsCount.count ?? 0,
      conversations: conversationsCount.count ?? 0,
      messages: messagesCount.count ?? 0,
      members: membersList.length
    }
  }

  // 3. Buscar agent_config e métricas de delivery da conta
  let agentConfig = null
  let deliveryMetrics = { orders_today: 0, revenue_today_cents: 0 }

  if (isMockMode) {
    agentConfig = {
      agent_name: 'Ana',
      enabled: true,
      model_id: 'meta-llama/llama-3-8b-instruct:free'
    }
    deliveryMetrics = {
      orders_today: 12,
      revenue_today_cents: 48500 // R$ 485,00
    }
  } else {
    const { supabaseAdmin } = await import('@/lib/ai/admin-client')
    const adminDb = supabaseAdmin()

    const { data: agentData } = await adminDb
      .from('agent_config')
      .select('*')
      .eq('account_id', id)
      .maybeSingle()

    if (agentData) {
      agentConfig = agentData
    }

    try {
      const { data: metricsData } = await adminDb
        .rpc('get_dashboard_metrics', { p_account_id: id })
      if (metricsData) {
        deliveryMetrics = {
          orders_today: metricsData.orders_today ?? 0,
          revenue_today_cents: metricsData.revenue_today_cents ?? 0
        }
      }
    } catch (e) {
      console.error('Error fetching admin dashboard metrics:', e)
    }
  }

  return (
    <AccountDetailClient
      initialAccount={account}
      initialOwner={owner}
      initialWhatsappConfig={whatsappConfig}
      initialMetrics={metrics}
      initialMembers={membersList}
      plans={plans}
      accountId={id}
      agentConfig={agentConfig}
      deliveryMetrics={deliveryMetrics}
    />
  )
}
