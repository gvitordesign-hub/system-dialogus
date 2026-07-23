"use client"

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'
import { formatCurrency } from '@/lib/currency'
import {
  MessageSquare,
  UserPlus,
  DollarSign,
  Send,
  ClipboardList,
  TrendingUp,
  AlertTriangle,
  Clock,
  ChevronRight,
} from 'lucide-react'

import {
  loadActivity,
  loadConversationsSeries,
  loadMetrics,
  loadPipelineDonut,
  loadResponseTime,
} from '@/lib/dashboard/queries'
import type {
  ActivityItem,
  ConversationsSeriesPoint,
  MetricsBundle,
  PipelineDonutData,
  ResponseTimeSummary,
} from '@/lib/dashboard/types'

import { MetricCard } from '@/components/dashboard/metric-card'
import { SkeletonCard } from '@/components/dashboard/skeleton'
import { QuickActions } from '@/components/dashboard/quick-actions'
import { ConversationsChart } from '@/components/dashboard/conversations-chart'
import { PipelineDonut } from '@/components/dashboard/pipeline-donut'
import { ResponseTimeChart } from '@/components/dashboard/response-time-chart'
import { ActivityFeed } from '@/components/dashboard/activity-feed'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import { useTranslations } from 'next-intl'

type RangeDays = 7 | 30 | 90

interface DeliveryMetrics {
  orders_today: number
  revenue_today_cents: number
  pending_orders: number
  ticket_average_cents: number
  orders_this_month: number
}

export default function DashboardPage() {
  const t = useTranslations('Dashboard.page')
  const { defaultCurrency, account } = useAuth()
  const [metrics, setMetrics] = useState<MetricsBundle | null>(null)
  const [metricsLoading, setMetricsLoading] = useState(true)

  // Delivery states
  const [deliveryMetrics, setDeliveryMetrics] = useState<DeliveryMetrics | null>(null)
  const [overdueNewCount, setOverdueNewCount] = useState(0)
  const [recentOrders, setRecentOrders] = useState<any[]>([])
  const [deliveryLoading, setDeliveryLoading] = useState(true)

  const [range, setRange] = useState<RangeDays>(30)
  const [series, setSeries] = useState<Record<RangeDays, ConversationsSeriesPoint[] | null>>({
    7: null,
    30: null,
    90: null,
  })
  const [seriesLoading, setSeriesLoading] = useState(true)

  const [pipeline, setPipeline] = useState<PipelineDonutData | null>(null)
  const [pipelineLoading, setPipelineLoading] = useState(true)

  const [responseTime, setResponseTime] = useState<ResponseTimeSummary | null>(null)
  const [responseTimeLoading, setResponseTimeLoading] = useState(true)

  const [activity, setActivity] = useState<ActivityItem[] | null>(null)
  const [activityLoading, setActivityLoading] = useState(true)

  const loadDeliveryData = useCallback(async (accountId: string) => {
    setDeliveryLoading(true)
    const db = createClient()
    try {
      // 1. Fetch RPC get_dashboard_metrics
      const { data: dMetrics, error: dErr } = await db.rpc('get_dashboard_metrics', {
        p_account_id: accountId,
      })
      if (!dErr && dMetrics) {
        setDeliveryMetrics(dMetrics as DeliveryMetrics)
      }

      // 2. Fetch overdue new orders (>15m)
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString()
      const { count: overdueCount } = await db
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('account_id', accountId)
        .eq('status', 'new')
        .lt('created_at', fifteenMinsAgo)
      
      setOverdueNewCount(overdueCount ?? 0)

      // 3. Fetch last 5 orders
      const { data: lastOrders } = await db
        .from('orders')
        .select('id, total_cents, status, created_at, contact:contacts(name)')
        .eq('account_id', accountId)
        .order('created_at', { ascending: false })
        .limit(5)

      setRecentOrders(lastOrders ?? [])
    } catch (e) {
      console.error('[dashboard] delivery failed:', e)
    } finally {
      setDeliveryLoading(false)
    }
  }, [])

  const loadAll = useCallback(() => {
    const db = createClient()

    void loadMetrics(db)
      .then((m) => setMetrics(m))
      .catch((err) => console.error('[dashboard] metrics failed:', err))
      .finally(() => setMetricsLoading(false))

    void loadConversationsSeries(db, 30)
      .then((s) => setSeries((prev) => ({ ...prev, 30: s })))
      .catch((err) => console.error('[dashboard] series failed:', err))
      .finally(() => setSeriesLoading(false))

    void loadPipelineDonut(db)
      .then((p) => setPipeline(p))
      .catch((err) => console.error('[dashboard] pipeline failed:', err))
      .finally(() => setPipelineLoading(false))

    void loadResponseTime(db)
      .then((r) => setResponseTime(r))
      .catch((err) => console.error('[dashboard] response time failed:', err))
      .finally(() => setResponseTimeLoading(false))

    void loadActivity(db, 50)
      .then((a) => setActivity(a))
      .catch((err) => console.error('[dashboard] activity failed:', err))
      .finally(() => setActivityLoading(false))

    if (account?.id) {
      void loadDeliveryData(account.id)
    }
  }, [account?.id, loadDeliveryData])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleRangeChange = useCallback(
    (r: RangeDays) => {
      setRange(r)
      if (series[r] !== null) return
      setSeriesLoading(true)
      const db = createClient()
      loadConversationsSeries(db, r)
        .then((s) => setSeries((prev) => ({ ...prev, [r]: s })))
        .catch((err) => console.error('[dashboard] series failed:', err))
        .finally(() => setSeriesLoading(false))
    },
    [series],
  )

  const formatBRL = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'new':
        return <Badge className="bg-blue-500 hover:bg-blue-600 text-white text-[10px] px-1 py-0">Novo</Badge>
      case 'confirmed':
        return <Badge className="bg-green-500 hover:bg-green-600 text-white text-[10px] px-1 py-0">Confirmado</Badge>
      case 'preparing':
        return <Badge className="bg-amber-500 hover:bg-amber-600 text-white text-[10px] px-1 py-0">Preparo</Badge>
      case 'out_for_delivery':
        return <Badge className="bg-purple-500 hover:bg-purple-600 text-white text-[10px] px-1 py-0">Rota</Badge>
      case 'delivered':
        return <Badge className="bg-gray-500 hover:bg-gray-600 text-white text-[10px] px-1 py-0">Entregue</Badge>
      case 'cancelled':
        return <Badge variant="destructive" className="text-[10px] px-1 py-0">Cancelado</Badge>
      default:
        return <Badge className="text-[10px] px-1 py-0">{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* HEADER DO ESTABELECIMENTO & DELIVERY STATUS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 shrink-0 font-bold text-lg">
            🍕
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black tracking-tight text-foreground">{account?.name || 'G7 MENU Delivery'}</h1>
              <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-2 py-0.5">
                🟢 Aberto
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">Operação em tempo real do seu estabelecimento e atendente IA</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/settings/delivery">
            <Button variant="outline" size="sm" className="text-xs font-semibold gap-1.5 border-border hover:bg-muted">
              Configurar Delivery
            </Button>
          </Link>
          <Link href="/orders">
            <Button size="sm" className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs gap-1.5 shadow-md">
              <ClipboardList className="w-3.5 h-3.5" />
              Painel de Pedidos
            </Button>
          </Link>
        </div>
      </div>

      {/* DELIVERY WIDGETS SECTION */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
            🛵 Métricas da Operação (Hoje)
          </h2>
          <Link href="/orders" className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-0.5">
            Ver Kanban completo <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {deliveryLoading ? (
            Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          ) : (
            <>
              <MetricCard
                title="Pedidos Hoje"
                value={deliveryMetrics?.orders_today.toString() ?? '0'}
                icon={ClipboardList}
                subtitle={`Mês atual: ${deliveryMetrics?.orders_this_month ?? 0}`}
              />
              <MetricCard
                title="Faturamento Hoje"
                value={formatBRL(deliveryMetrics?.revenue_today_cents ?? 0)}
                icon={TrendingUp}
                subtitle={`Ticket Médio: ${formatBRL(deliveryMetrics?.ticket_average_cents ?? 0)}`}
              />
              <MetricCard
                title="⏳ Pedidos Pendentes"
                value={overdueNewCount.toString()}
                icon={AlertTriangle}
                subtitle="Em aberto há mais de 15 min"
              />
              {/* Últimos Pedidos Widget */}
              <div className="rounded-xl border bg-card p-4 shadow-sm flex flex-col space-y-2 col-span-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Últimos Pedidos
                </span>
                <div className="flex-1 flex flex-col gap-1.5 overflow-y-auto max-h-[75px] [scrollbar-width:none]">
                  {recentOrders.map((ord) => (
                    <div key={ord.id} className="flex justify-between items-center text-xs">
                      <span className="font-semibold truncate max-w-[90px]">
                        {ord.contact?.name ?? 'Cliente'}
                      </span>
                      <span className="font-bold text-muted-foreground">
                        {formatBRL(ord.total_cents)}
                      </span>
                      {getStatusBadge(ord.status)}
                    </div>
                  ))}
                  {recentOrders.length === 0 && (
                    <span className="text-xs text-muted-foreground text-center py-2">
                      Sem pedidos recentes
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <hr className="border-border my-2" />

      {/* CRM Metric cards */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold tracking-tight text-foreground">
          📊 Atendimento CRM & Contatos
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {metricsLoading || !metrics ? (
            Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
          ) : (
            <>
              <MetricCard
                title={t('activeConversations')}
                value={metrics.activeConversations.current.toLocaleString()}
                icon={MessageSquare}
                delta={{
                  sign: metrics.activeConversations.previous,
                  label: deltaLabel(
                    metrics.activeConversations.previous, 
                    t('newTodayVsYesterday'), 
                    t('noChange', { suffix: t('newTodayVsYesterday') })
                  ),
                }}
              />
              <MetricCard
                title={t('newContactsToday')}
                value={metrics.newContactsToday.current.toLocaleString()}
                icon={UserPlus}
                delta={{
                  sign:
                    metrics.newContactsToday.current - metrics.newContactsToday.previous,
                  label: deltaLabel(
                    metrics.newContactsToday.current - metrics.newContactsToday.previous,
                    t('vsYesterday'),
                    t('noChange', { suffix: t('vsYesterday') })
                  ),
                }}
              />
              <MetricCard
                title={t('openDealsValue')}
                value={formatCurrency(metrics.openDealsValue, defaultCurrency)}
                icon={DollarSign}
                subtitle={t('openDeals', { count: metrics.openDealsCount })}
              />
              <MetricCard
                title={t('messagesSentToday')}
                value={metrics.messagesSentToday.current.toLocaleString()}
                icon={Send}
                delta={{
                  sign:
                    metrics.messagesSentToday.current - metrics.messagesSentToday.previous,
                  label: deltaLabel(
                    metrics.messagesSentToday.current - metrics.messagesSentToday.previous,
                    t('vsYesterday'),
                    t('noChange', { suffix: t('vsYesterday') })
                  ),
                }}
              />
            </>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <QuickActions />

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="h-full lg:col-span-3">
          <ConversationsChart
            series={series}
            loading={seriesLoading}
            range={range}
            onRangeChange={handleRangeChange}
          />
        </div>
        <div className="h-full lg:col-span-2">
          <PipelineDonut
            data={pipeline}
            loading={pipelineLoading}
            currency={defaultCurrency}
          />
        </div>
      </div>

      {/* Response time */}
      <ResponseTimeChart data={responseTime} loading={responseTimeLoading} />

      {/* Activity feed */}
      <ActivityFeed items={activity} loading={activityLoading} />
    </div>
  )
}

// ------------------------------------------------------------

function deltaLabel(delta: number, suffix: string, noChangeLabel: string): string {
  if (delta === 0) return noChangeLabel
  const sign = delta > 0 ? '+' : ''
  return `${sign}${delta.toLocaleString()} ${suffix}`
}
