import { supabaseAdmin } from '@/lib/flows/admin-client';
import { decrypt } from '@/lib/whatsapp/encryption';

interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Busca a configuração da IA para a conta especificada.
 */
export async function getAgentConfig(accountId: string) {
  const { data, error } = await supabaseAdmin()
    .from('agent_config')
    .select('*')
    .eq('account_id', accountId)
    .maybeSingle();

  if (error) {
    console.error('[openrouter] Error fetching agent config:', error);
    return null;
  }

  if (!data) return null;

  let apiKey = '';
  if (data.openrouter_key) {
    try {
      apiKey = decrypt(data.openrouter_key);
    } catch (e) {
      console.error('[openrouter] Failed to decrypt OpenRouter API Key:', e);
    }
  }

  return {
    ...data,
    apiKey,
  };
}

/**
 * Lista os modelos disponíveis no OpenRouter.
 */
export async function listOpenRouterModels(apiKey?: string) {
  try {
    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const res = await fetch('https://openrouter.ai/api/v1/models', {
      method: 'GET',
      headers,
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch models from OpenRouter: HTTP ${res.status}`);
    }

    const json = await res.json();
    return json.data || [];
  } catch (e) {
    console.error('[openrouter] Error listing models:', e);
    return [];
  }
}

/**
 * Realiza busca RAG na base de conhecimento local via busca textual do PostgreSQL.
 */
export async function searchKnowledgeBase(accountId: string, query: string): Promise<string> {
  if (!query || query.trim().length === 0) return '';

  try {
    // Busca textual em português
    const { data, error } = await supabaseAdmin()
      .from('agent_knowledge')
      .select('title, content')
      .eq('account_id', accountId)
      .textSearch('content', query, {
        config: 'portuguese',
        type: 'plain',
      })
      .limit(3);

    if (error) {
      console.error('[openrouter] RAG FTS error:', error);
      return '';
    }

    if (!data || data.length === 0) {
      // Fallback simples com ILIKE caso o FTS não encontre nada (ex: termos curtos ou siglas)
      const { data: fallbackData } = await supabaseAdmin()
        .from('agent_knowledge')
        .select('title, content')
        .eq('account_id', accountId)
        .or(`content.ilike.%${query}%,title.ilike.%${query}%`)
        .limit(3);

      if (fallbackData && fallbackData.length > 0) {
        return formatKnowledgeContext(fallbackData);
      }
      return '';
    }

    return formatKnowledgeContext(data);
  } catch (e) {
    console.error('[openrouter] searchKnowledgeBase failed:', e);
    return '';
  }
}

function formatKnowledgeContext(items: { title: string; content: string }[]): string {
  return items
    .map((item) => `[CONHECIMENTO: ${item.title}]\n${item.content}`)
    .join('\n\n');
}

/**
 * Gera uma resposta do Agente de IA utilizando OpenRouter e RAG.
 */
export async function generateAgentResponse(
  accountId: string,
  conversationId: string,
  incomingText: string
): Promise<string | null> {
  const config = await getAgentConfig(accountId);
  if (!config || !config.enabled || !config.apiKey) {
    return null;
  }

  // 1. Buscar base de conhecimento relevante (RAG)
  const knowledgeContext = await searchKnowledgeBase(accountId, incomingText);

  // 2. Montar prompt do sistema
  let systemPrompt = config.instructions || 'Você é um assistente de atendimento útil.';
  if (knowledgeContext) {
    systemPrompt += `\n\nUse as seguintes informações da nossa base de conhecimento para responder às dúvidas do cliente se forem pertinentes. Responda de maneira natural, direta e amigável:\n\n${knowledgeContext}`;
  }

  // 3. Buscar histórico da conversa (últimas 12 mensagens)
  const { data: dbMessages, error: dbError } = await supabaseAdmin()
    .from('messages')
    .select('sender_type, content_text, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(12);

  if (dbError) {
    console.error('[openrouter] Error fetching message history:', dbError);
    return null;
  }

  // 4. Mapear histórico para formato de chat da API
  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
  ];

  if (dbMessages && dbMessages.length > 0) {
    for (const msg of dbMessages) {
      if (!msg.content_text) continue;
      
      const role = msg.sender_type === 'customer' ? 'user' : 'assistant';
      messages.push({
        role,
        content: msg.content_text,
      });
    }
  }

  // Se a última mensagem obtida do banco não for a mensagem atual (ex: delay de inserção), adicionamos
  const lastMsg = messages[messages.length - 1];
  if (!lastMsg || lastMsg.content !== incomingText) {
    messages.push({
      role: 'user',
      content: incomingText,
    });
  }

  // 5. Chamar OpenRouter
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'https://wacrm.tech',
        'X-Title': 'WACRM AI Agent',
      },
      body: JSON.stringify({
        model: config.model_id,
        messages,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[openrouter] OpenRouter API error (HTTP ${response.status}):`, errorText);
      return null;
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    
    if (reply) {
      return reply.trim();
    }
    return null;
  } catch (e) {
    console.error('[openrouter] OpenRouter fetch failed:', e);
    return null;
  }
}
