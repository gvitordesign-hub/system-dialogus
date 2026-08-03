import type { SupabaseClient } from '@supabase/supabase-js'
import type { AiProvider, AiUsage } from './types'

export interface LogAiUsageArgs {
  accountId: string
  /** Null for a draft not tied to one thread, or when the row was
   *  deleted between generation and logging. */
  conversationId: string | null
  mode: 'auto_reply' | 'draft'
  provider: AiProvider
  model: string
  /** Provider usage; a no-op when null (nothing worth recording). */
  usage: AiUsage | null
}

/**
 * Calcula a estimativa de custo financeiro em USD com base no modelo e contagem de tokens.
 * Preços aproximados por 1M tokens (Prompt / Completion):
 * - DeepSeek Chat / v3 / v4: $0.14 / $0.28
 * - GPT-4o-mini: $0.15 / $0.60
 * - GPT-4o: $2.50 / $10.00
 * - Claude 3.5 Haiku: $0.80 / $4.00
 */
export function estimateCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const m = model.toLowerCase();

  let promptRatePerMillion = 0.15; // default fallback (estilo gpt-4o-mini)
  let completionRatePerMillion = 0.60;

  if (m.includes('deepseek')) {
    promptRatePerMillion = 0.14;
    completionRatePerMillion = 0.28;
  } else if (m.includes('gpt-4o-mini')) {
    promptRatePerMillion = 0.15;
    completionRatePerMillion = 0.60;
  } else if (m.includes('gpt-4o')) {
    promptRatePerMillion = 2.50;
    completionRatePerMillion = 10.00;
  } else if (m.includes('claude-3-5-haiku') || m.includes('haiku')) {
    promptRatePerMillion = 0.80;
    completionRatePerMillion = 4.00;
  } else if (m.includes('claude-3-5-sonnet') || m.includes('sonnet')) {
    promptRatePerMillion = 3.00;
    completionRatePerMillion = 15.00;
  }

  const promptCost = (promptTokens / 1_000_000) * promptRatePerMillion;
  const completionCost = (completionTokens / 1_000_000) * completionRatePerMillion;

  return promptCost + completionCost;
}

/**
 * Best-effort append to `ai_usage_log` — one row per LLM call, for cost
 * visibility on the account's BYO key. NEVER throws: usage accounting
 * must not fail a reply the customer is waiting on, so any DB error is
 * logged and swallowed. Skips entirely when the provider didn't report
 * usage (we'd only be writing zeros).
 */
export async function logAiUsage(
  db: SupabaseClient,
  args: LogAiUsageArgs,
): Promise<void> {
  if (!args.usage) return
  try {
    const costUsd = estimateCostUsd(
      args.model,
      args.usage.promptTokens,
      args.usage.completionTokens
    );

    const { error } = await db.from('ai_usage_log').insert({
      account_id: args.accountId,
      conversation_id: args.conversationId,
      mode: args.mode,
      provider: args.provider,
      model: args.model,
      prompt_tokens: args.usage.promptTokens,
      completion_tokens: args.usage.completionTokens,
      total_tokens: args.usage.totalTokens,
      estimated_cost_usd: costUsd,
    })
    if (error) {
      // Se a coluna estimated_cost_usd ainda não existir na tabela, faz fallback sem a coluna
      if (error.message?.includes('estimated_cost_usd') || error.code === 'PGRST204') {
        await db.from('ai_usage_log').insert({
          account_id: args.accountId,
          conversation_id: args.conversationId,
          mode: args.mode,
          provider: args.provider,
          model: args.model,
          prompt_tokens: args.usage.promptTokens,
          completion_tokens: args.usage.completionTokens,
          total_tokens: args.usage.totalTokens,
        });
      } else {
        console.error('[ai usage] log insert failed:', error)
      }
    }
  } catch (err) {
    console.error('[ai usage] log insert threw:', err)
  }
}
