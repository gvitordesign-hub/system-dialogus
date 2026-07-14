import { NextResponse } from 'next/server';
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account';

// POST - Altera o status de pausa (agent_paused) do robô para uma conversa
export async function POST(request: Request) {
  try {
    const ctx = await getCurrentAccount();

    const body = await request.json().catch(() => null);
    if (!body || !body.conversation_id || typeof body.paused !== 'boolean') {
      return NextResponse.json({ error: 'Conversation ID and paused state are required' }, { status: 400 });
    }

    const { conversation_id, paused } = body;

    const { data: updatedConversation, error } = await ctx.supabase
      .from('conversations')
      .update({
        agent_paused: paused,
        updated_at: new Date().toISOString(),
      })
      .eq('id', conversation_id)
      .eq('account_id', ctx.accountId)
      .select('id, agent_paused')
      .single();

    if (error) {
      console.error('[POST /api/agent/toggle-pause] update error:', error);
      return NextResponse.json({ error: 'Failed to update conversation state' }, { status: 500 });
    }

    return NextResponse.json({ conversation: updatedConversation });
  } catch (err) {
    return toErrorResponse(err);
  }
}
