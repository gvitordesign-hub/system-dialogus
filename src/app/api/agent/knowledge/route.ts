import { NextResponse } from 'next/server';
import { requireRole, getCurrentAccount, toErrorResponse } from '@/lib/auth/account';

// GET - Retorna todos os itens da base de conhecimento
export async function GET() {
  try {
    const ctx = await getCurrentAccount();

    const { data: knowledge, error } = await ctx.supabase
      .from('agent_knowledge')
      .select('*')
      .eq('account_id', ctx.accountId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[GET /api/agent/knowledge] error:', error);
      return NextResponse.json({ error: 'Failed to fetch knowledge base' }, { status: 500 });
    }

    return NextResponse.json({ knowledge });
  } catch (err) {
    return toErrorResponse(err);
  }
}

// POST - Cria um novo item na base de conhecimento (Agent+)
export async function POST(request: Request) {
  try {
    const ctx = await requireRole('agent');

    const body = await request.json().catch(() => null);
    if (!body || !body.title || !body.content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    const { title, content } = body;

    if (title.trim().length > 200) {
      return NextResponse.json({ error: 'Title must be 200 characters or less' }, { status: 400 });
    }
    if (content.trim().length > 10000) {
      return NextResponse.json({ error: 'Content must be 10,000 characters or less' }, { status: 400 });
    }

    const { data: newItem, error } = await ctx.supabase
      .from('agent_knowledge')
      .insert({
        account_id: ctx.accountId,
        title: title.trim(),
        content: content.trim(),
      })
      .select('*')
      .single();

    if (error) {
      console.error('[POST /api/agent/knowledge] insert error:', error);
      return NextResponse.json({ error: 'Failed to create knowledge item' }, { status: 500 });
    }

    return NextResponse.json({ item: newItem });
  } catch (err) {
    return toErrorResponse(err);
  }
}

// PUT - Atualiza um item existente na base de conhecimento (Admin+)
export async function PUT(request: Request) {
  try {
    const ctx = await requireRole('admin');

    const body = await request.json().catch(() => null);
    if (!body || !body.id || !body.title || !body.content) {
      return NextResponse.json({ error: 'ID, title, and content are required' }, { status: 400 });
    }

    const { id, title, content } = body;

    const { data: updatedItem, error } = await ctx.supabase
      .from('agent_knowledge')
      .update({
        title: title.trim(),
        content: content.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('account_id', ctx.accountId)
      .select('*')
      .single();

    if (error) {
      console.error('[PUT /api/agent/knowledge] update error:', error);
      return NextResponse.json({ error: 'Failed to update knowledge item' }, { status: 500 });
    }

    return NextResponse.json({ item: updatedItem });
  } catch (err) {
    return toErrorResponse(err);
  }
}

// DELETE - Remove um item da base de conhecimento (Admin+)
export async function DELETE(request: Request) {
  try {
    const ctx = await requireRole('admin');

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const { error } = await ctx.supabase
      .from('agent_knowledge')
      .delete()
      .eq('id', id)
      .eq('account_id', ctx.accountId);

    if (error) {
      console.error('[DELETE /api/agent/knowledge] delete error:', error);
      return NextResponse.json({ error: 'Failed to delete knowledge item' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
