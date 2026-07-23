import { redirect } from 'next/navigation'
import { checkSuperAdmin } from '@/lib/auth/admin-check'
import { supabaseAdmin } from '@/lib/ai/admin-client'
import { buildDeliverySystemPrompt } from '@/lib/ai/delivery-prompt'
import { TestAgentClient } from './test-agent-client'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function TestAgentPage({ params }: PageProps) {
  const { id: accountId } = await params

  // 1. Authorization check
  const isAdmin = await checkSuperAdmin()
  if (!isAdmin) {
    redirect('/dashboard')
  }

  const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY

  let agentName = 'Ana'
  let businessName = 'Estabelecimento'
  let enabled = false
  let systemPrompt = ''

  if (isMockMode) {
    agentName = 'Ana (Simulado)'
    businessName = 'GVitor Sistemas'
    enabled = true
    systemPrompt = 'PROMPT SIMULADO PARA SUPER ADMIN'
  } else {
    const adminDb = supabaseAdmin()

    const { data: agentConfig } = await adminDb
      .from('agent_config')
      .select('agent_name, enabled')
      .eq('account_id', accountId)
      .maybeSingle()

    const { data: account } = await adminDb
      .from('accounts')
      .select('name')
      .eq('id', accountId)
      .maybeSingle()

    if (agentConfig) {
      agentName = agentConfig.agent_name || 'Ana'
      enabled = agentConfig.enabled
    }
    if (account) {
      businessName = account.name
    }

    try {
      systemPrompt = await buildDeliverySystemPrompt(accountId, undefined, adminDb)
    } catch (e) {
      console.error('Failed to generate prompt for test agent:', e)
      systemPrompt = 'Erro ao gerar o prompt do sistema.'
    }
  }

  return (
    <TestAgentClient
      accountId={accountId}
      initialAgentName={agentName}
      initialBusinessName={businessName}
      initialEnabled={enabled}
      systemPrompt={systemPrompt}
      isMock={isMockMode}
    />
  )
}
