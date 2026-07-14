import { NextResponse } from 'next/server';
import { requireRole, getCurrentAccount, toErrorResponse } from '@/lib/auth/account';
import { encrypt } from '@/lib/whatsapp/encryption';

// GET - Retorna a configuração do Agente de IA para a conta
export async function GET() {
  try {
    const ctx = await getCurrentAccount();
    
    const { data: config, error } = await ctx.supabase
      .from('agent_config')
      .select('*')
      .eq('account_id', ctx.accountId)
      .maybeSingle();

    if (error) {
      console.error('[GET /api/agent/config] error:', error);
      return NextResponse.json({ error: 'Failed to fetch config' }, { status: 500 });
    }

    if (!config) {
      return NextResponse.json({
        config: {
          enabled: false,
          model_id: 'meta-llama/llama-3-8b-instruct:free',
          instructions: '',
          has_key: false,
        },
      });
    }

    return NextResponse.json({
      config: {
        enabled: config.enabled,
        model_id: config.model_id,
        instructions: config.instructions,
        has_key: !!config.openrouter_key,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

// POST - Atualiza a configuração do Agente de IA (Admin+)
export async function POST(request: Request) {
  try {
    const ctx = await requireRole('admin');

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { enabled, openrouter_key, model_id, instructions } = body;

    const updateData: Record<string, unknown> = {
      account_id: ctx.accountId,
      enabled: !!enabled,
      model_id: model_id || 'meta-llama/llama-3-8b-instruct:free',
      instructions: instructions || '',
      updated_at: new Date().toISOString(),
    };

    // Só encripta e salva a chave se ela foi alterada (não mascarada) e fornecida
    if (openrouter_key && openrouter_key !== '••••••••') {
      try {
        updateData.openrouter_key = encrypt(openrouter_key.trim());
      } catch (e) {
        console.error('[POST /api/agent/config] Encryption error:', e);
        return NextResponse.json({ error: 'Encryption failed' }, { status: 500 });
      }
    }

    const { data: config, error } = await ctx.supabase
      .from('agent_config')
      .upsert(updateData, { onConflict: 'account_id' })
      .select('*')
      .single();

    if (error) {
      console.error('[POST /api/agent/config] upsert error:', error);
      return NextResponse.json({ error: 'Failed to save config' }, { status: 500 });
    }

    return NextResponse.json({
      config: {
        enabled: config.enabled,
        model_id: config.model_id,
        instructions: config.instructions,
        has_key: !!config.openrouter_key,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
