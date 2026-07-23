'use client'

import React, { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Bot, Send, Loader2, UserCircle2, ChevronDown, ChevronUp, CheckCircle, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface TestAgentClientProps {
  accountId: string
  initialAgentName: string
  initialBusinessName: string
  initialEnabled: boolean
  systemPrompt: string
  isMock: boolean
}

interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export function TestAgentClient({
  accountId,
  initialAgentName,
  initialBusinessName,
  initialEnabled,
  systemPrompt,
  isMock
}: TestAgentClientProps) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [showPrompt, setShowPrompt] = useState(false)
  const [messages, setMessages] = useState<ChatTurn[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [savingStatus, setSavingStatus] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages, sending])

  // Simula o chat chamando POST /api/ai/playground
  const handleSendMessage = async () => {
    const text = input.trim()
    if (!text || sending) return

    const nextMessages: ChatTurn[] = [...messages, { role: 'user', content: text }]
    setMessages(nextMessages)
    setInput('')
    setSending(true)

    try {
      const res = await fetch('/api/ai/playground', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId, // Envia accountId para override no Super Admin
          messages: nextMessages
        })
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Erro na simulação do agente.')
      }

      setMessages([
        ...nextMessages,
        { role: 'assistant', content: data.reply || 'Sem resposta.' }
      ])
    } catch (e: any) {
      toast.error(e.message || 'Falha ao obter resposta do agente.')
      setMessages(messages)
      setInput(text)
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSendMessage()
    }
  }

  // Atualiza a ativação do agente
  const updateAgentStatus = async (nextEnabled: boolean) => {
    setSavingStatus(true)
    try {
      if (isMock) {
        setEnabled(nextEnabled)
        toast.success(`Agente ${nextEnabled ? 'aprovado e ativado' : 'reprovado'} com sucesso (Modo Simulado).`)
      } else {
        const supabase = createClient()
        const { error } = await supabase
          .from('agent_config')
          .update({ enabled: nextEnabled })
          .eq('account_id', accountId)

        if (error) throw error

        setEnabled(nextEnabled)
        toast.success(`Status do agente atualizado para: ${nextEnabled ? 'Ativo' : 'Inativo'}`)
      }
    } catch (e: any) {
      toast.error(e.message || 'Falha ao atualizar status do agente.')
    } finally {
      setSavingStatus(false)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in-50 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/accounts/${accountId}`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              🧪 Testar Agente: {initialAgentName} — {initialBusinessName}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Simule a conversa com a IA da conta e aprove/reprove para produção.
            </p>
          </div>
        </div>

        <div>
          {enabled ? (
            <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-500 font-bold px-3 py-1 rounded-full text-xs">
              🟢 Ativo
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 bg-rose-500/10 text-rose-500 font-bold px-3 py-1 rounded-full text-xs">
              🔴 Inativo
            </span>
          )}
        </div>
      </div>

      {/* Seção Prompt Completo */}
      <Card className="shadow-sm border">
        <CardHeader className="flex flex-row items-center justify-between pb-3 space-y-0">
          <div>
            <CardTitle className="text-sm font-bold">Prompt do Sistema Gerado</CardTitle>
            <CardDescription className="text-xs">Visualize as instruções, cardápio e variáveis que a IA recebe.</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPrompt(!showPrompt)}
            className="text-xs h-8"
          >
            {showPrompt ? (
              <>
                Ocultar Prompt <ChevronUp className="ml-1 h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Mostrar Prompt <ChevronDown className="ml-1 h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </CardHeader>
        {showPrompt && (
          <CardContent className="border-t pt-3">
            <pre className="p-3 bg-muted text-[10px] font-mono rounded-lg overflow-y-auto max-h-60 border border-border whitespace-pre-wrap leading-relaxed select-all">
              {systemPrompt || 'Nenhum prompt gerado.'}
            </pre>
          </CardContent>
        )}
      </Card>

      {/* Simulação e Aprovação Grid */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Chat Simulator Column */}
        <div className="md:col-span-2 flex h-[50vh] min-h-[400px] flex-col rounded-xl border border-border bg-card shadow-sm">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3 bg-muted/15">
            <Bot className="h-4 w-4 text-[#6c5ce7] animate-pulse" />
            <span className="text-xs font-semibold text-foreground">Simulador de Conversa</span>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 bg-muted/5 [scrollbar-width:thin]">
            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-muted-foreground p-8">
                <Bot className="mb-2 h-8 w-8 text-muted-foreground/35" />
                <p className="font-semibold text-foreground">Envie uma mensagem fictícia para iniciar o teste</p>
                <p className="mt-0.5 max-w-xs text-[11px]">
                  Isso simulará a resposta exata do bot baseada no cardápio, horários e histórico do cliente.
                </p>
              </div>
            )}

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <Bot className="mt-1 h-4 w-4 shrink-0 text-[#6c5ce7]" />
                )}
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs shadow-sm ${
                    m.role === 'user'
                      ? 'bg-[#6c5ce7] text-white rounded-br-none'
                      : 'bg-muted border text-foreground rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                </div>
                {m.role === 'user' && (
                  <UserCircle2 className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Bot className="h-4 w-4 text-[#6c5ce7] animate-bounce" />
                <Loader2 className="h-3 w-3 animate-spin text-[#6c5ce7]" /> Processando...
              </div>
            )}
          </div>

          <div className="flex items-end gap-2 border-t border-border p-3 bg-background">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Simular mensagem do cliente..."
              rows={1}
              className="flex-1 resize-none rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground placeholder-muted-foreground outline-none focus:border-[#6c5ce7]/50"
            />
            <Button
              size="sm"
              onClick={handleSendMessage}
              disabled={!input.trim() || sending}
              className="h-8 w-8 shrink-0 p-0 rounded-lg bg-[#6c5ce7] hover:bg-[#6c5ce7]/90"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
              ) : (
                <Send className="h-3.5 w-3.5 text-white" />
              )}
            </Button>
          </div>
        </div>

        {/* Approval Column */}
        <div className="space-y-4">
          <Card className="shadow-sm border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold">Controle de Produção</CardTitle>
              <CardDescription className="text-xs">Libere ou pause o agente de IA para esta conta.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                onClick={() => updateAgentStatus(true)}
                disabled={savingStatus || enabled}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 text-xs h-9"
              >
                {savingStatus ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                Aprovar & Ativar Agente
              </Button>

              <Button
                onClick={() => updateAgentStatus(false)}
                disabled={savingStatus || !enabled}
                variant="outline"
                className="w-full border-rose-200 text-rose-600 hover:bg-rose-50 flex items-center justify-center gap-1.5 text-xs h-9"
              >
                {savingStatus ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Reprovar & Pausar
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
