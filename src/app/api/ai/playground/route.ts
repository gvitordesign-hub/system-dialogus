import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'
import { loadAiConfig } from '@/lib/ai/config'
import { retrieveKnowledge } from '@/lib/ai/knowledge'
import { generateReply } from '@/lib/ai/generate'
import { buildSystemPrompt } from '@/lib/ai/defaults'
import { latestUserMessage } from '@/lib/ai/query'
import { AiError, type ChatMessage } from '@/lib/ai/types'
import { buildDeliverySystemPrompt } from '@/lib/ai/delivery-prompt'

// Keep the tested transcript bounded, mirroring the live context window.
const MAX_TURNS = 20

// GET /api/ai/playground
// Retorna metadados do agente de delivery e o prompt atual para fins de debug
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('agent')

    const { data: agentConfig } = await supabase
      .from('agent_config')
      .select('agent_name')
      .eq('account_id', accountId)
      .maybeSingle()

    const { data: account } = await supabase
      .from('accounts')
      .select('name')
      .eq('id', accountId)
      .maybeSingle()

    const isDelivery = !!agentConfig?.agent_name
    let systemPrompt = ''

    if (isDelivery) {
      systemPrompt = await buildDeliverySystemPrompt(accountId, undefined, supabase)
    } else {
      const config = await loadAiConfig(supabase, accountId, { requireActive: false })
      systemPrompt = buildSystemPrompt({
        userPrompt: config?.systemPrompt || '',
        mode: 'auto_reply',
        knowledge: [],
      })
    }

    return NextResponse.json({
      isDelivery,
      agentName: agentConfig?.agent_name || 'Ana',
      businessName: account?.name || 'Estabelecimento',
      systemPrompt,
    })
  } catch (err) {
    return toErrorResponse(err)
  }
}

// POST /api/ai/playground (agent+)
// Chat de teste stateless
export async function POST(request: Request) {
  try {
    const { supabase, accountId: sessionAccountId, userId } = await requireRole('agent')

    const limit = checkRateLimit(`ai-playground:${userId}`, RATE_LIMITS.aiDraft)
    if (!limit.success) return rateLimitResponse(limit)

    const body = await request.json().catch(() => null)
    const rawMessages = Array.isArray(body?.messages) ? body.messages : null
    if (!rawMessages) {
      return NextResponse.json({ error: 'messages is required' }, { status: 400 })
    }

    // Permitir que o Super Admin passe o ID da conta a ser testada
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_super_admin')
      .eq('user_id', userId)
      .maybeSingle()

    const accountId = (profile?.is_super_admin && body?.accountId)
      ? body.accountId
      : sessionAccountId

    const messages: ChatMessage[] = rawMessages
      .filter(
        (m: unknown): m is ChatMessage =>
          !!m &&
          typeof m === 'object' &&
          ((m as ChatMessage).role === 'user' ||
            (m as ChatMessage).role === 'assistant') &&
          typeof (m as ChatMessage).content === 'string' &&
          (m as ChatMessage).content.trim().length > 0,
      )
      .slice(-MAX_TURNS)

    if (messages.length === 0) {
      return NextResponse.json(
        { error: 'Send a message to test the agent.' },
        { status: 400 },
      )
    }

    const config = await loadAiConfig(supabase, accountId, {
      requireActive: false,
    }).catch((err) => {
      console.error('[ai/playground] loadAiConfig error:', err)
      throw new AiError('Stored API key could not be decrypted.', {
        code: 'key_decrypt_failed',
        status: 400,
      })
    })

    if (!config) {
      return NextResponse.json(
        {
          error: 'No agent configured yet. Add your provider key in Setup.',
          code: 'ai_not_configured',
        },
        { status: 400 },
      )
    }

    // 1. Verifica se a conta possui configuração de delivery
    const { data: agentConfig } = await supabase
      .from('agent_config')
      .select('agent_name')
      .eq('account_id', accountId)
      .maybeSingle()

    let systemPrompt = ''

    if (agentConfig?.agent_name) {
      // 2. Modo Delivery: Constrói prompt de delivery dinamicamente
      systemPrompt = await buildDeliverySystemPrompt(accountId, undefined, supabase)
    } else {
      // 3. Modo CRM Geral: Constrói prompt padrão com base de conhecimento
      const knowledge = await retrieveKnowledge(
        supabase,
        accountId,
        config,
        latestUserMessage(messages),
      )
      systemPrompt = buildSystemPrompt({
        userPrompt: config.systemPrompt,
        mode: 'auto_reply',
        knowledge,
      })
    }

    const { text, handoff } = await generateReply({ config, systemPrompt, messages })
    return NextResponse.json({ reply: text, handoff })
  } catch (err) {
    if (err instanceof AiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status },
      )
    }
    return toErrorResponse(err)
  }
}
