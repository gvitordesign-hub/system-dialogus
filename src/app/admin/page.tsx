import React from 'react'
import { redirect } from 'next/navigation'
import { checkSuperAdmin } from '@/lib/auth/admin-check'
import { createClient } from '@/lib/supabase/server'
import { 
  Building2, 
  Users, 
  MessageSquare, 
  Settings, 
  Activity, 
  CheckCircle,
  Clock
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function AdminDashboardPage() {
  const isAdmin = await checkSuperAdmin()
  if (!isAdmin) {
    redirect('/dashboard')
  }

  const supabase = await createClient()

  // Fetch metrics (works under mock and real database clients)
  const { data: accounts } = await supabase.from('accounts').select('*')
  const { data: contacts } = await supabase.from('contacts').select('*')
  const { data: messages } = await supabase.from('messages').select('*')
  const { data: whatsappConfigs } = await supabase.from('whatsapp_config').select('*')

  const totalAccounts = accounts?.length ?? 0
  const totalContacts = contacts?.length ?? 0
  const totalMessages = messages?.length ?? 0
  const activeChannels = whatsappConfigs?.filter((c: any) => c.status === 'connected').length ?? 0

  return (
    <div className="space-y-8">
      {/* Welcome & Info */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Painel Geral</h2>
        <p className="text-muted-foreground">
          Visão geral do ecossistema multi-tenant e monitoramento de canais ativos.
        </p>
      </div>

      {/* Grid Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contas de Clientes</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAccounts}</div>
            <p className="text-xs text-muted-foreground mt-1">Empresas ativas cadastradas</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contatos Salvos</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalContacts}</div>
            <p className="text-xs text-muted-foreground mt-1">Total de leads/clientes integrados</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mensagens Enviadas/Recebidas</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalMessages}</div>
            <p className="text-xs text-muted-foreground mt-1">Tráfego de mensagens no WhatsApp</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Canais WhatsApp Conectados</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeChannels}</div>
            <p className="text-xs text-muted-foreground mt-1">Números ativos no Meta Cloud API</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* System Activity Logs */}
        <Card className="col-span-4 shadow-sm">
          <CardHeader>
            <CardTitle>Serviços do Sistema</CardTitle>
            <CardDescription>Status das APIs e integradores em tempo real.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted/40 rounded-lg">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <div>
                  <p className="text-sm font-medium leading-none">Webhook Meta WhatsApp</p>
                  <p className="text-xs text-muted-foreground mt-1">Recebimento ativo de eventos</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                Operacional
              </span>
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/40 rounded-lg">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <div>
                  <p className="text-sm font-medium leading-none">Supabase Auth & Database</p>
                  <p className="text-xs text-muted-foreground mt-1">Tráfego de dados e permissões RLS</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                Operacional
              </span>
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/40 rounded-lg">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <div>
                  <p className="text-sm font-medium leading-none">Engine de Automações & Flows</p>
                  <p className="text-xs text-muted-foreground mt-1">Execução de gatilhos automáticos</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                Operacional
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Quick System Settings summary */}
        <Card className="col-span-3 shadow-sm">
          <CardHeader>
            <CardTitle>Configurações Globais</CardTitle>
            <CardDescription>Limites e regras default de locação.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Limite contatos / conta:</span>
                <span className="font-semibold">50.000</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Limite membros / conta:</span>
                <span className="font-semibold">20</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Criptografia AES-256:</span>
                <span className="text-emerald-500 font-semibold">Ativada</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Modo de Operação:</span>
                <span className="font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 text-xs">
                  Simulação / SaaS
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
