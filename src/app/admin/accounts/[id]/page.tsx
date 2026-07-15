'use client'

import React, { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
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
  Check
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface AdminAccountDetailPageProps {
  params: Promise<{ id: string }>
}

export default function AdminAccountDetailPage({ params }: AdminAccountDetailPageProps) {
  const router = useRouter()
  const { id } = use(params)
  
  const [account, setAccount] = useState<any>(null)
  const [plans, setPlans] = useState<any[]>([])
  const [metrics, setMetrics] = useState({
    contacts: 0,
    conversations: 0,
    messages: 0,
    members: 0
  })
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState('')

  const supabase = createClient()

  const loadData = async () => {
    try {
      setLoading(true)
      
      // Fetch plans list
      const { data: plansData } = await supabase.from('plans').select('*')
      setPlans(plansData || [])

      // Fetch account details
      const { data: accountData, error: accountErr } = await supabase
        .from('accounts')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (accountErr || !accountData) {
        toast.error('Cliente não encontrado.')
        router.push('/admin/accounts')
        return
      }

      setAccount(accountData)
      setSelectedPlanId(accountData.plan_id || '')

      // Fetch metrics
      const [contactsCount, conversationsCount, messagesCount, membersCount] = await Promise.all([
        supabase.from('contacts').select('*', { count: 'exact', head: true }).eq('account_id', id),
        supabase.from('conversations').select('*', { count: 'exact', head: true }).eq('account_id', id),
        supabase.from('messages').select('*', { count: 'exact', head: true }).eq('account_id', id),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_id', id)
      ])

      setMetrics({
        contacts: contactsCount.count ?? 0,
        conversations: conversationsCount.count ?? 0,
        messages: messagesCount.count ?? 0,
        members: membersCount.count ?? 0
      })

    } catch (err) {
      console.error('Error loading account detail:', err)
      toast.error('Erro ao carregar detalhes do cliente.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [id])

  const toggleStatus = async () => {
    if (!account) return
    const nextStatus = account.status === 'suspended' ? 'active' : 'suspended'

    try {
      setUpdating(true)
      const supabase = createClient()
      
      const { error } = await supabase
        .from('accounts')
        .update({ status: nextStatus })
        .eq('id', id)

      if (error) throw error

      // Update mock storage if in mock mode
      const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
      if (isMockMode && typeof window !== 'undefined') {
        const storedAccounts = JSON.parse(localStorage.getItem('mock:accounts') || '[]')
        const updated = storedAccounts.map((a: any) => {
          if (a.id === id) return { ...a, status: nextStatus }
          return a
        })
        localStorage.setItem('mock:accounts', JSON.stringify(updated))
      }

      toast.success(`Cliente ${nextStatus === 'suspended' ? 'suspenso' : 'ativado'} com sucesso!`)
      setAccount({ ...account, status: nextStatus })
    } catch (err: any) {
      toast.error(err.message || 'Erro ao atualizar status.')
    } finally {
      setUpdating(false)
    }
  }

  const changePlan = async (planId: string) => {
    try {
      setUpdating(true)
      const supabase = createClient()
      
      const { error } = await supabase
        .from('accounts')
        .update({ plan_id: planId })
        .eq('id', id)

      if (error) throw error

      // Update mock storage if in mock mode
      const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
      if (isMockMode && typeof window !== 'undefined') {
        const storedAccounts = JSON.parse(localStorage.getItem('mock:accounts') || '[]')
        const updated = storedAccounts.map((a: any) => {
          if (a.id === id) return { ...a, plan_id: planId }
          return a
        })
        localStorage.setItem('mock:accounts', JSON.stringify(updated))
      }

      toast.success('Plano atualizado com sucesso!')
      setSelectedPlanId(planId)
      setAccount({ ...account, plan_id: planId })
    } catch (err: any) {
      toast.error(err.message || 'Erro ao alterar plano.')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const selectedPlanObj = plans.find(p => p.id === account?.plan_id)

  return (
    <div className="space-y-6">
      {/* Navigation & Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push('/admin/accounts')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight">{account?.name}</h2>
            {account?.status === 'suspended' ? (
              <span className="flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 dark:bg-red-950/20 px-2 py-0.5 rounded-full">
                <AlertCircle className="h-3.5 w-3.5" />
                Suspenso
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ativo
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground font-mono mt-1 select-all">
            ID da Conta: {account?.id}
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contatos</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.contacts}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Leads integrados</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversas</CardTitle>
            <Smartphone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.conversations}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Chats abertos</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mensagens</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.messages}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Total trafegado</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Membros</CardTitle>
            <User className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.members}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Agentes cadastrados</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Subscriptions & Configuration Details */}
        <Card className="md:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle>Configurações de Assinatura & SaaS</CardTitle>
            <CardDescription>Gerencie o plano comercial e chaves do Stripe para faturamento.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4 border-b pb-4">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground font-semibold">Subdomínio (Slug)</span>
                <p className="text-sm font-medium font-mono">{account?.slug || 'Sem subdomínio'}.dialogu.app</p>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground font-semibold">Plano Atual</span>
                <p className="text-sm font-bold text-primary">{selectedPlanObj?.name || 'Sem plano'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-b pb-4">
              <div className="space-y-1 flex items-start gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <span className="text-xs text-muted-foreground font-semibold">Fim do Trial / Vencimento</span>
                  <p className="text-sm font-medium">
                    {account?.trial_ends_at ? new Date(account.trial_ends_at).toLocaleDateString() : 'Nenhum trial cadastrado'}
                  </p>
                </div>
              </div>
              <div className="space-y-1 flex items-start gap-2">
                <Coins className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <span className="text-xs text-muted-foreground font-semibold">Preço Mensal</span>
                  <p className="text-sm font-medium">
                    {selectedPlanObj?.price_cents ? `R$ ${(selectedPlanObj.price_cents / 100).toFixed(2)} / mês` : 'Gratuito'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-sm">Identificadores de Faturamento</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">Stripe Customer ID</span>
                  <p className="text-xs font-mono select-all truncate bg-muted/50 p-2 rounded border">
                    {account?.stripe_customer_id || 'Não integrado'}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">Stripe Subscription ID</span>
                  <p className="text-xs font-mono select-all truncate bg-muted/50 p-2 rounded border">
                    {account?.stripe_subscription_id || 'Não integrado'}
                  </p>
                </div>
              </div>
            </div>

            {/* Plan selector */}
            <div className="space-y-2 pt-4 border-t">
              <Label className="text-sm font-semibold">Alterar Plano Comercial</Label>
              <div className="grid grid-cols-3 gap-3">
                {plans.map((p) => {
                  const isCurrent = p.id === account?.plan_id
                  return (
                    <button
                      key={p.id}
                      onClick={() => changePlan(p.id)}
                      disabled={updating || isCurrent}
                      className={cn(
                        "flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all",
                        isCurrent 
                          ? "border-primary bg-primary/5 text-primary ring-1 ring-primary font-bold" 
                          : "border-border hover:bg-muted/50 text-foreground"
                      )}
                    >
                      <span className="text-sm">{p.name}</span>
                      <span className="text-xs text-muted-foreground font-normal mt-1">R$ ${(p.price_cents / 100).toFixed(2)}/mês</span>
                      {isCurrent && <Check className="h-3 w-3 mt-1 text-primary" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Operational / Security Actions */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Ações Operacionais</CardTitle>
            <CardDescription>Gerenciamento de status do ambiente.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <span className="text-xs text-muted-foreground font-semibold">Estado do Tenant</span>
              <div className="flex items-center justify-between">
                <span className="text-sm">Bloquear / Suspender</span>
                {account?.status === 'suspended' ? (
                  <Button 
                    variant="outline" 
                    onClick={toggleStatus} 
                    disabled={updating}
                    className="flex items-center gap-2 text-emerald-600 border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 hover:text-emerald-700"
                  >
                    <Unlock className="h-4 w-4" />
                    Ativar
                  </Button>
                ) : (
                  <Button 
                    variant="destructive" 
                    onClick={toggleStatus} 
                    disabled={updating}
                    className="flex items-center gap-2"
                  >
                    <Lock className="h-4 w-4" />
                    Suspender
                  </Button>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground leading-normal">
                Ao suspender a conta, todos os agentes vinculados a ela serão redirecionados para a tela de bloqueio e não poderão acessar o painel.
              </p>
            </div>

            <div className="pt-4 border-t space-y-2">
              <div className="flex gap-2 text-xs text-amber-600 bg-amber-500/5 border border-amber-500/20 p-3 rounded-lg">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <div className="leading-relaxed">
                  <p className="font-semibold">Notas Administrativas</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Modificações nesta tela alteram instantaneamente o faturamento do cliente. Modifique com atenção.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
