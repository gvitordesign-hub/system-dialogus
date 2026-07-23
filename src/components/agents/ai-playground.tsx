'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Bot, RotateCcw, Send, Loader2, UserCircle2, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  /** assistant-only: the agent signalled a human handoff on this turn. */
  handoff?: boolean;
}

interface PlaygroundMetadata {
  isDelivery: boolean;
  agentName: string;
  businessName: string;
  systemPrompt: string;
}

export function AiPlayground({ onGoToSetup }: { onGoToSetup?: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [metadata, setMetadata] = useState<PlaygroundMetadata | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Carrega configurações e prompt no mount
  useEffect(() => {
    async function loadMeta() {
      try {
        const res = await fetch('/api/ai/playground');
        if (res.ok) {
          const data = await res.json();
          setMetadata(data);
        }
      } catch (e) {
        console.error('Falha ao carregar metadados do playground:', e);
      }
    }
    void loadMeta();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [turns, sending]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;

    const next: Turn[] = [...turns, { role: 'user', content: text }];
    setTurns(next);
    setInput('');
    setSending(true);
    try {
      const res = await fetch('/api/ai/playground', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: next.map((t) => ({ role: t.role, content: t.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === 'ai_not_configured') {
          toast.error('No agent configured yet — finish Setup first.');
        } else {
          toast.error(data.error ?? "Couldn't get a reply.");
        }
        setTurns(turns);
        setInput(text);
        return;
      }
      setTurns([
        ...next,
        {
          role: 'assistant',
          content:
            typeof data.reply === 'string' && data.reply.trim()
              ? data.reply
              : '',
          handoff: Boolean(data.handoff),
        },
      ]);
    } catch {
      toast.error("Couldn't reach the agent.");
      setTurns(turns);
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <div className="flex flex-col space-y-4">
      {/* Informações do Agente e prompt colapsável */}
      {metadata && (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {metadata.isDelivery ? '🤖 Agente de Delivery' : '🤖 Agente Geral'}
              </p>
              <h3 className="text-base font-bold text-foreground mt-0.5">
                {metadata.isDelivery
                  ? `🧪 Testando: ${metadata.agentName} — ${metadata.businessName}`
                  : `🧪 Testando: Configuração Padrão`}
              </h3>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPrompt(!showPrompt)}
              className="text-xs"
            >
              {showPrompt ? (
                <>
                  Ocultar Prompt <ChevronUp className="ml-1.5 h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Ver Prompt do Sistema <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>

          {showPrompt && (
            <div className="mt-2 space-y-1">
              <span className="text-[11px] font-bold text-muted-foreground">Prompt do Sistema (Debug):</span>
              <pre className="p-3 bg-muted text-[10px] font-mono rounded-lg overflow-y-auto max-h-48 border border-border whitespace-pre-wrap leading-relaxed select-all">
                {metadata.systemPrompt || 'Nenhum prompt carregado.'}
              </pre>
            </div>
          )}
        </div>
      )}

      <div className="flex h-[60vh] min-h-[420px] flex-col rounded-xl border border-border bg-card shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3 bg-muted/10">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-primary animate-pulse" />
            <span className="text-sm font-medium text-foreground">Playground</span>
            <span className="text-xs text-muted-foreground">
              — simule conversas com o robô como se fosse o cliente no WhatsApp
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setTurns([])}
            disabled={turns.length === 0 || sending}
            className="text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Limpar Histórico
          </Button>
        </div>

        {/* Transcript */}
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 bg-muted/5 [scrollbar-width:thin]">
          {turns.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground p-8">
              <Bot className="mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="font-semibold text-foreground">Envie uma mensagem para começar o teste</p>
              <p className="mt-1 text-xs max-w-sm">
                O playground simula o fluxo completo da IA, utilizando o cardápio, horários e histórico do cliente (Handoff e comandos inclusos).
              </p>
              {onGoToSetup && !metadata?.isDelivery && (
                <Button
                  variant="link"
                  size="sm"
                  onClick={onGoToSetup}
                  className="mt-2 h-auto p-0 text-xs text-primary"
                >
                  Configuração pendente? Ajustar preferências <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              )}
            </div>
          )}

          {turns.map((t, i) => (
            <div
              key={i}
              className={cn(
                'flex gap-2.5',
                t.role === 'user' ? 'justify-end' : 'justify-start',
              )}
            >
              {t.role === 'assistant' && (
                <Bot className="mt-1 h-5 w-5 shrink-0 text-primary" />
              )}
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm',
                  t.role === 'user'
                    ? 'rounded-br-sm bg-primary text-primary-foreground'
                    : 'rounded-bl-sm bg-card border text-foreground',
                )}
              >
                {t.content && <p className="whitespace-pre-wrap leading-relaxed">{t.content}</p>}
                {t.role === 'assistant' && t.handoff && (
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-xs text-amber-500 font-medium',
                      t.content && 'mt-2 border-t border-border/50 pt-1.5',
                    )}
                  >
                    <UserCircle2 className="h-4 w-4 shrink-0" />
                    Solicitou transferência para atendente humano
                  </p>
                )}
              </div>
              {t.role === 'user' && (
                <UserCircle2 className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Bot className="h-5 w-5 text-primary animate-bounce" />
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Aguardando resposta...
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="flex items-end gap-2 border-t border-border p-3 bg-background">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Digite uma mensagem simulando o cliente..."
            rows={1}
            className="flex-1 resize-none rounded-xl border border-border bg-muted px-4 py-2.5 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary/50"
          />
          <Button
            size="sm"
            onClick={send}
            disabled={!input.trim() || sending}
            className="h-10 w-10 shrink-0 p-0 rounded-xl bg-primary hover:bg-primary/90"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4 text-primary-foreground" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
