import { dispatchInboundToAiReply } from '../ai/auto-reply';

interface DispatchArgs {
  accountId: string;
  conversationId: string;
  contactId: string;
  configOwnerUserId: string;
}

const DEFAULT_DEBOUNCE_MS = 4000;

// Mapeamento em memória de timers ativos por conversationId
const pendingDebounces = new Map<string, NodeJS.Timeout>();

/**
 * Agenda o disparo do atendimento por IA com debounce.
 * Se novas mensagens chegarem na mesma conversa dentro do intervalo (ex: 4 segundos),
 * o timer anterior é cancelado e um novo é iniciado. Isso garante que rajadas de
 * mensagens picadas do cliente sejam agrupadas em uma única resposta da IA.
 */
export function scheduleDebouncedAiReply(
  args: DispatchArgs,
  delayMs = DEFAULT_DEBOUNCE_MS
): void {
  const { conversationId } = args;

  // Se já houver um timer agendado para esta conversa, cancela
  if (pendingDebounces.has(conversationId)) {
    clearTimeout(pendingDebounces.get(conversationId)!);
    pendingDebounces.delete(conversationId);
  }

  // Define novo timer
  const timer = setTimeout(() => {
    pendingDebounces.delete(conversationId);

    // Executa a IA de forma assíncrona sem travar a thread
    void dispatchInboundToAiReply(args).catch((err) => {
      console.error(`[debounce] Erro ao disparar resposta da IA para conversa ${conversationId}:`, err);
    });
  }, delayMs);

  pendingDebounces.set(conversationId, timer);
}
