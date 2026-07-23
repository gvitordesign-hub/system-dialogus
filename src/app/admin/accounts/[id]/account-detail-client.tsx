'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  Building2, 
  ArrowLeft, 
  Users, 
  MessageSquare, 
  User, 
  CheckCircle2, 
  AlertCircle, 
  Smartphone,
  ShieldAlert,
  Coins,
  Calendar,
  Lock,
  Unlock,
  Check,
  Save,
  Link2,
  Trash2,
  Bot,
  ClipboardList,
  DollarSign
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface AccountBranding {
  brand_name: string | null
  accent_theme: string | null
  logo_url: string | null
}

interface AccountDetailClientProps {
  initialAccount: any
  initialOwner: any
  initialWhatsappConfig: any
  initialMetrics: any
  initialMembers: any[]
  plans: any[]
  accountId: string
  agentConfig?: any
  deliveryMetrics?: any
}

export function AccountDetailClient({
  initialAccount,
  initialOwner,
  initialWhatsappConfig,
  initialMetrics,
  initialMembers,
  plans,
  accountId,
  agentConfig,
  deliveryMetrics
}: AccountDetailClientProps) {
  const router = useRouter()
  
  // Account settings state
  const [account, setAccount] = useState(initialAccount)
  const [name, setName] = useState(initialAccount.name || '')
  const [slug, setSlug] = useState(initialAccount.slug || '')
  const [planId, setPlanId] = useState(initialAccount.plan_id || '')
  const [status, setStatus] = useState(initialAccount.status || 'active')
  const [trialEndsAt, setTrialEndsAt] = useState(
    initialAccount.trial_ends_at ? new Date(initialAccount.trial_ends_at).toISOString().split('T')[0] : ''
  )

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Handle PATCH submit
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !slug.trim()) {
      toast.error('Nome e Slug são obrigatórios.')
      return
    }

    try {
      setSaving(true)
      const response = await fetch(`/api/admin/accounts/${accountId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name,
          slug,
          plan_id: planId || null,
          status,
          trial_ends_at: trialEndsAt ? new Date(trialEndsAt).toISOString() : null
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao salvar alterações.')
      }

      // Sync mock client-side database if in mock mode
      const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
      if (isMockMode && typeof window !== 'undefined') {
        const storedAccounts = JSON.parse(localStorage.getItem('mock:accounts') || '[]')
        const updated = storedAccounts.map((a: any) => {
          if (a.id === accountId) {
            return {
              ...a,
              name,
              slug,
              plan_id: planId || null,
              status,
              trial_ends_at: trialEndsAt ? new Date(trialEndsAt).toISOString() : null
            }
          }
          return a
        })
        localStorage.setItem('mock:accounts', JSON.stringify(updated))
      }

      setAccount({
        ...account,
        name,
        slug,
        plan_id: planId || null,
        status,
        trial_ends_at: trialEndsAt ? new Date(trialEndsAt).toISOString() : null
      })

      toast.success('Configurações do cliente salvas com sucesso!')
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar configurações.')
    } finally {
      setSaving(false)
    }
  }

  // Handle status toggle (suspension)
  const handleToggleStatus = async () => {
    const nextStatus = status === 'suspended' ? 'active' : 'suspended'
    try {
      setSaving(true)
      const response = await fetch(`/api/admin/accounts/${accountId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: nextStatus })
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao alterar status da conta.')
      }

      // Sync mock client-side database if in mock mode
      const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
      if (isMockMode && typeof window !== 'undefined') {
        const storedAccounts = JSON.parse(localStorage.getItem('mock:accounts') || '[]')
        const updated = storedAccounts.map((a: any) => {
          if (a.id === accountId) return { ...a, status: nextStatus }
          return a
        })
        localStorage.setItem('mock:accounts', JSON.stringify(updated))
      }

      setStatus(nextStatus)
      setAccount({ ...account, status: nextStatus })
      toast.success(`Cliente ${nextStatus === 'suspended' ? 'suspenso' : 'ativado'} com sucesso!`)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao alterar status da conta.')
    } finally {
      setSaving(false)
    }
  }

  // Handle soft delete (cancellation)
  const handleSoftDelete = async () => {
    if (!confirm('Deseja realmente cancelar a assinatura deste cliente? O acesso será revogado.')) {
      return
    }

    try {
      setDeleting(true)
      const response = await fetch(`/api/admin/accounts/${accountId}`, {
        method: 'DELETE'
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao cancelar conta.')
      }

      // Sync mock client-side database if in mock mode
      const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
      if (isMockMode && typeof window !== 'undefined') {
        const storedAccounts = JSON.parse(localStorage.getItem('mock:accounts') || '[]')
        const updated = storedAccounts.map((a: any) => {
          if (a.id === accountId) return { ...a, status: 'canceled' }
          return a
        })
        localStorage.setItem('mock:accounts', JSON.stringify(updated))
      }

      setStatus('canceled')
      setAccount({ ...account, status: 'canceled' })
      toast.success('Assinatura do cliente cancelada com sucesso.')
    } catch (err: any) {
      toast.error(err.message || 'Erro ao cancelar conta.')
    } finally {
      setDeleting(false)
    }
  }

  // Get status color badges
  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'active':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Ativo
          </span>
        )
      case 'trialing':
      case 'trial':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950/20 border border-amber-500/20 px-2.5 py-0.5 rounded-full">
            <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
            Período de Teste
          </span>
        )
      case 'suspended':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 dark:bg-rose-950/20 border border-rose-500/20 px-2.5 py-0.5 rounded-full">
            <Lock className="h-3.5 w-3.5" />
            Suspenso
          </span>
        )
      case 'canceled':
      default:
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 dark:bg-slate-900 border border-slate-500/10 px-2.5 py-0.5 rounded-full">
            <AlertCircle className="h-3.5 w-3.5 text-slate-500" />
            Cancelado
          </span>
        )
    }
  }

  const selectedPlanObj = plans.find(p => p.id === planId)

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in-50 duration-200">
      {/* Header and Back navigation */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push('/admin/accounts')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">{name}</h2>
            {getStatusBadge(status)}
          </div>
          <p className="text-xs text-muted-foreground font-mono mt-1 select-all">
            ID da Conta: {accountId}
          </p>
        </div>
      </div>

      {/* Delivery Metrics */}
      <div className="space-y-3">
        <h3 className="text-base font-bold tracking-tight text-[#6c5ce7] flex items-center gap-1.5">
          🛵 Operação de Delivery
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="shadow-sm border border-[#6c5ce7]/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Pedidos Hoje</CardTitle>
              <ClipboardList className="h-4 w-4 text-[#6c5ce7]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{deliveryMetrics?.orders_today ?? 0}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5">Pedidos registrados hoje</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border border-[#6c5ce7]/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Faturamento Hoje</CardTitle>
              <DollarSign className="h-4 w-4 text-[#6c5ce7]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                  (deliveryMetrics?.revenue_today_cents ?? 0) / 100
                )}
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">Faturamento bruto hoje</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border border-[#6c5ce7]/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Agente IA</CardTitle>
              <Bot className="h-4 w-4 text-[#6c5ce7]" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold flex items-center gap-1.5 truncate">
                {agentConfig?.agent_name || 'Ana'}
                {agentConfig?.enabled ? (
                  <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded">Ativo</span>
                ) : (
                  <span className="text-[10px] font-bold text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded">Inativo</span>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground truncate mt-0.5" title={agentConfig?.model_id}>
                {agentConfig?.model_id || 'meta-llama/llama-3-8b-instruct:free'}
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-sm border border-[#6c5ce7]/20">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Conexão WhatsApp</CardTitle>
              <Smartphone className="h-4 w-4 text-[#6c5ce7]" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold flex items-center gap-1.5">
                {initialWhatsappConfig?.status === 'connected' ? (
                  <span className="text-emerald-500 flex items-center gap-1">Conectado</span>
                ) : (
                  <span className="text-rose-500 flex items-center gap-1">Desconectado</span>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground truncate mt-0.5" title={initialWhatsappConfig?.phone_number_id}>
                ID: {initialWhatsappConfig?.phone_number_id || 'Não conectado'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Actions panel */}
        <Card className="shadow-sm border p-4 flex flex-wrap items-center justify-between gap-4 mt-2 bg-muted/20">
          <div className="space-y-0.5">
            <h4 className="text-xs font-bold text-foreground">Ações da Operação</h4>
            <p className="text-[11px] text-muted-foreground">Teste e aprove as configurações do agente ou gerencie o cardápio.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => router.push(`/admin/accounts/${accountId}/test-agent`)}
              className="bg-[#6c5ce7] text-white hover:bg-[#6c5ce7]/90 text-xs h-8"
            >
              🔄 Testar Agente
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toast.info('Visualização do cardápio está disponível no menu do cliente.')}
              className="text-xs h-8"
            >
              📋 Ver Cardápio
            </Button>
          </div>
        </Card>
      </div>

      <hr className="border-border my-6" />

      {/* Metrics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Contatos Salvos</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{initialMetrics.contacts}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Contatos isolados</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Conversas</CardTitle>
            <Smartphone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{initialMetrics.conversations}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Chats em andamento</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Mensagens</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{initialMetrics.messages}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Tráfego total</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Membros Ativos</CardTitle>
            <User className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{initialMetrics.members}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Agentes autorizados</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Settings & Details */}
        <div className="md:col-span-2 space-y-6">
          {/* Edit Form */}
          <Card className="shadow-sm border">
            <CardHeader>
              <CardTitle>Editar Cadastro do Cliente</CardTitle>
              <CardDescription>Atualize as informações comerciais, domínio do subdomínio e faturamento.</CardDescription>
            </CardHeader>
            <form onSubmit={handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome Comercial</Label>
                    <Input 
                      id="name" 
                      value={name} 
                      onChange={(e) => setName(e.target.value)}
                      required 
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="slug">Subdomínio (Slug)</Label>
                    <div className="flex rounded-md shadow-sm">
                      <Input 
                        id="slug" 
                        value={slug} 
                        onChange={(e) => setSlug(e.target.value)}
                        className="rounded-r-none"
                        required 
                        disabled={saving}
                      />
                      <span className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-input bg-muted text-muted-foreground text-xs font-semibold font-mono">
                        .dialogu.app
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="plan">Plano Comercial</Label>
                    <select
                      id="plan"
                      value={planId}
                      onChange={(e) => setPlanId(e.target.value)}
                      disabled={saving}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">Sem plano definido</option>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — R$ {(p.price_cents / 100).toFixed(2)}/mês
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="trial">Fim do Trial / Vencimento</Label>
                    <Input 
                      id="trial" 
                      type="date"
                      value={trialEndsAt} 
                      onChange={(e) => setTrialEndsAt(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t flex justify-end">
                  <Button type="submit" disabled={saving} className="flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    {saving ? 'Salvando...' : 'Salvar Alterações'}
                  </Button>
                </div>
              </CardContent>
            </form>
          </Card>

          {/* Members Table */}
          <Card className="shadow-sm border">
            <CardHeader>
              <CardTitle>Membros da Equipe ({initialMembers.length})</CardTitle>
              <CardDescription>Agentes e administradores vinculados à conta da empresa.</CardDescription>
            </CardHeader>
            <CardContent>
              {initialMembers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhum membro cadastrado.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b text-muted-foreground font-semibold text-xs">
                        <th className="py-2.5">Nome</th>
                        <th className="py-2.5">Email</th>
                        <th className="py-2.5">Função</th>
                        <th className="py-2.5 text-right">Cadastrado em</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {initialMembers.map((m) => (
                        <tr key={m.id} className="text-foreground hover:bg-muted/40 transition-colors">
                          <td className="py-3 font-medium">{m.full_name || 'Sem nome'}</td>
                          <td className="py-3 font-mono text-xs">{m.email}</td>
                          <td className="py-3">
                            <span className={cn(
                              "text-[10px] font-bold px-2 py-0.5 rounded-full border",
                              m.account_role === 'owner' ? "bg-amber-50 text-amber-700 border-amber-500/20" :
                              m.account_role === 'admin' ? "bg-indigo-50 text-indigo-700 border-indigo-500/20" :
                              "bg-slate-100 text-slate-700 border-slate-500/10"
                            )}>
                              {m.account_role}
                            </span>
                          </td>
                          <td className="py-3 text-right text-xs text-muted-foreground">
                            {new Date(m.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Operational Sidebars */}
        <div className="space-y-6">
          {/* Account Details Checklist */}
          <Card className="shadow-sm border">
            <CardHeader>
              <CardTitle>Detalhes Operacionais</CardTitle>
              <CardDescription>Resumo dos serviços integrados.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">Proprietário</span>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="truncate">
                    <p className="text-sm font-medium leading-none">{initialOwner?.full_name || 'Desconhecido'}</p>
                    <span className="text-xs text-muted-foreground font-mono">{initialOwner?.email}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t pt-3">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block font-sans">Meta Cloud API</span>
                <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/40">
                  <div className="flex items-center gap-2 truncate">
                    <Smartphone className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="truncate">
                      <p className="text-xs font-semibold leading-none">Chave WhatsApp</p>
                      <span className="text-[10px] text-muted-foreground font-mono block max-w-[130px] truncate mt-0.5">
                        ID: {initialWhatsappConfig.phone_number_id || 'Não configurada'}
                      </span>
                    </div>
                  </div>
                  {initialWhatsappConfig.status === 'connected' ? (
                    <span className="flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-500/10">
                      Conectado
                    </span>
                  ) : (
                    <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-500/10">
                      Desconectado
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2 border-t pt-3">
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">Faturamento Stripe</span>
                <div className="grid gap-2 text-xs">
                  <div className="flex justify-between border-b pb-1">
                    <span className="text-muted-foreground">Preço Plano</span>
                    <span className="font-semibold text-primary">
                      {selectedPlanObj?.price_cents ? `R$ ${(selectedPlanObj.price_cents / 100).toFixed(2)}/mês` : 'Sem plano'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b pb-1">
                    <span className="text-muted-foreground">Criada em</span>
                    <span className="font-medium">{new Date(account.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="flex flex-col gap-1 mt-1">
                    <span className="text-muted-foreground text-[10px]">Stripe Customer ID</span>
                    <span className="font-mono text-[10px] bg-muted/60 p-1.5 rounded border select-all truncate block">
                      {account.stripe_customer_id || 'Não cadastrado'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-muted-foreground text-[10px]">Stripe Subscription ID</span>
                    <span className="font-mono text-[10px] bg-muted/60 p-1.5 rounded border select-all truncate block">
                      {account.stripe_subscription_id || 'Não cadastrado'}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Center */}
          <Card className="shadow-sm border">
            <CardHeader>
              <CardTitle>Central de Ações</CardTitle>
              <CardDescription>Gerencie o status operacional do cliente.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Bloquear acesso</span>
                  {status === 'suspended' ? (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={handleToggleStatus}
                      disabled={saving}
                      className="text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-500/20 text-xs"
                    >
                      <Unlock className="h-3.5 w-3.5 mr-1" />
                      Reativar
                    </Button>
                  ) : (
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      onClick={handleToggleStatus}
                      disabled={saving}
                      className="text-xs"
                    >
                      <Lock className="h-3.5 w-3.5 mr-1" />
                      Suspender
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground leading-normal">
                  Contas suspensas barram o login e exibem uma página de contato financeiro para os agentes.
                </p>
              </div>

              <div className="space-y-2 border-t pt-3">
                <div className="flex items-center justify-between text-sm">
                  <span>Cancelar Assinatura</span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleSoftDelete}
                    disabled={deleting || status === 'canceled'}
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Cancelar
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground leading-normal">
                  Muda o status da conta para &apos;canceled&apos; mantendo os dados preservados no banco para auditoria posterior.
                </p>
              </div>

              <div className="pt-3 border-t">
                <div className="flex gap-2 p-2.5 rounded bg-amber-500/5 border border-amber-500/20 text-amber-600 dark:text-amber-300">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="text-[9px] leading-relaxed">
                    <strong>Atenção:</strong> Alterações nesta área afetam o login dos colaboradores da empresa e podem interferir na fatura do Stripe.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
