'use client'

import { useEffect, useState, useMemo } from 'react'
import { BarChart3, TrendingUp, Award, Clock, DollarSign, Tag, ShoppingBag, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface ReportStats {
  ordersCount: number
  totalRevenue: number
  avgTicket: number
  avgDeliveryFee: number
  peakHour: string
  mostSoldProducts: { name: string; quantity: number; revenue: number }[]
  dailySeries: { date: string; count: number; revenue: number }[]
}

export default function ReportsPage() {
  const { account } = useAuth()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<ReportStats | null>(null)

  useEffect(() => {
    const accountId = account?.id
    if (!accountId) return

    async function loadReportsData() {
      setLoading(true)
      const db = createClient()
      try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

        // 1. Busca todos os pedidos dos últimos 30 dias (não cancelados)
        const { data: orders } = await db
          .from('orders')
          .select('id, created_at, total_cents, delivery_fee_cents, status')
          .eq('account_id', accountId)
          .neq('status', 'cancelled')
          .gte('created_at', thirtyDaysAgo)

        // 2. Busca itens de pedidos vendidos
        const { data: items } = await db
          .from('order_items')
          .select('item_name, quantity, total_cents')
          .eq('account_id', accountId)

        const ordersList = orders || []
        const itemsList = items || []

        // --- CÁLCULO DE MÉTRICAS GERAIS ---
        const totalRev = ordersList.reduce((sum: number, o: any) => sum + o.total_cents, 0)
        const totalFee = ordersList.reduce((sum: number, o: any) => sum + o.delivery_fee_cents, 0)
        const avgTicket = ordersList.length > 0 ? totalRev / ordersList.length : 0
        const avgDeliveryFee = ordersList.length > 0 ? totalFee / ordersList.length : 0

        // Horário de Pico
        const hoursMap: Record<number, number> = {}
        ordersList.forEach((o: any) => {
          const hr = new Date(o.created_at).getHours()
          hoursMap[hr] = (hoursMap[hr] || 0) + 1
        })
        let peakHr = 'N/A'
        let maxHrCount = 0
        Object.entries(hoursMap).forEach(([hr, count]) => {
          if (count > maxHrCount) {
            maxHrCount = count
            peakHr = `${hr.padStart(2, '0')}:00`
          }
        })

        // Ranking de Produtos
        const productsMap: Record<string, { quantity: number; revenue: number }> = {}
        itemsList.forEach((i: any) => {
          const current = productsMap[i.item_name] || { quantity: 0, revenue: 0 }
          productsMap[i.item_name] = {
            quantity: current.quantity + i.quantity,
            revenue: current.revenue + i.total_cents,
          }
        })
        const ranking = Object.entries(productsMap)
          .map(([name, val]) => ({ name, ...val }))
          .sort((a, b) => b.quantity - a.quantity)
          .slice(0, 5)

        // Série Diária (Últimos 7 dias com pedidos)
        const dailyMap: Record<string, { count: number; revenue: number }> = {}
        // Inicializa últimos 7 dias
        for (let i = 6; i >= 0; i--) {
          const dateStr = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
          })
          dailyMap[dateStr] = { count: 0, revenue: 0 }
        }

        ordersList.forEach((o: any) => {
          const dateStr = new Date(o.created_at).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
          })
          if (dailyMap[dateStr] !== undefined) {
            dailyMap[dateStr].count += 1
            dailyMap[dateStr].revenue += o.total_cents
          }
        })

        const dailySeries = Object.entries(dailyMap).map(([date, val]) => ({
          date,
          ...val,
        }))

        setStats({
          ordersCount: ordersList.length,
          totalRevenue: totalRev,
          avgTicket,
          avgDeliveryFee,
          peakHour: peakHr,
          mostSoldProducts: ranking,
          dailySeries,
        })
      } catch (err) {
        console.error('Falha ao processar dados de relatórios:', err)
      } finally {
        setLoading(false)
      }
    }

    void loadReportsData()
  }, [account?.id])

  const formatBRL = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  }

  // --- SVG CHART LAYOUT GENERATORS ---
  const renderBarChart = (series: { date: string; count: number }[]) => {
    const maxVal = Math.max(...series.map((s) => s.count), 5)
    const height = 140
    const width = 450
    const barWidth = 30
    const gap = 20

    return (
      <svg className="w-full h-auto" viewBox={`0 0 ${width} ${height + 30}`} preserveAspectRatio="xMidYMid meet">
        {/* Y Axis Grid lines */}
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = height * (1 - ratio) + 10
          return (
            <g key={idx}>
              <line x1="30" y1={y} x2={width - 10} y2={y} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3 3" />
              <text x="5" y={y + 4} fill="var(--muted-foreground)" className="text-[10px] font-medium">
                {Math.round(maxVal * ratio)}
              </text>
            </g>
          )
        })}

        {/* Bars */}
        {series.map((s, idx) => {
          const barHeight = maxVal > 0 ? (s.count / maxVal) * height : 0
          const x = 40 + idx * (barWidth + gap)
          const y = height - barHeight + 10

          return (
            <g key={idx} className="group">
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx="4"
                fill="#6c5ce7"
                className="hover:fill-[#6c5ce7]/85 transition-colors duration-200 cursor-pointer"
              />
              {/* Tooltip value */}
              <text
                x={x + barWidth / 2}
                y={y - 5}
                textAnchor="middle"
                fill="var(--foreground)"
                className="text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {s.count}
              </text>
              {/* X Axis labels */}
              <text x={x + barWidth / 2} y={height + 25} textAnchor="middle" fill="var(--muted-foreground)" className="text-[9px] font-semibold">
                {s.date}
              </text>
            </g>
          )
        })}
      </svg>
    )
  }

  const renderLineChart = (series: { date: string; revenue: number }[]) => {
    const maxVal = Math.max(...series.map((s) => s.revenue), 10000)
    const height = 140
    const width = 450
    const stepX = 55

    // Calcula os pontos da linha
    const points = series
      .map((s, idx) => {
        const x = 45 + idx * stepX
        const y = height - (s.revenue / maxVal) * height + 10
        return `${x},${y}`
      })
      .join(' ')

    return (
      <svg className="w-full h-auto" viewBox={`0 0 ${width} ${height + 30}`} preserveAspectRatio="xMidYMid meet">
        {/* Y Grid lines */}
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = height * (1 - ratio) + 10
          return (
            <g key={idx}>
              <line x1="35" y1={y} x2={width - 10} y2={y} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3 3" />
              <text x="2" y={y + 4} fill="var(--muted-foreground)" className="text-[8px] font-medium">
                {formatBRL(maxVal * ratio)}
              </text>
            </g>
          )
        })}

        {/* Poliline path */}
        {points && (
          <>
            <polyline fill="none" stroke="#6c5ce7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
            {/* Dots */}
            {series.map((s, idx) => {
              const x = 45 + idx * stepX
              const y = height - (s.revenue / maxVal) * height + 10

              return (
                <g key={idx} className="group">
                  <circle
                    cx={x}
                    cy={y}
                    r="4"
                    fill="var(--background)"
                    stroke="#6c5ce7"
                    strokeWidth="2"
                    className="hover:r-5 cursor-pointer transition-all"
                  />
                  {/* Tooltip value */}
                  <text
                    x={x}
                    y={y - 8}
                    textAnchor="middle"
                    fill="var(--foreground)"
                    className="text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    {formatBRL(s.revenue)}
                  </text>
                  {/* X Axis labels */}
                  <text x={x} y={height + 25} textAnchor="middle" fill="var(--muted-foreground)" className="text-[9px] font-semibold">
                    {s.date}
                  </text>
                </g>
              )
            })}
          </>
        )}
      </svg>
    )
  }

  if (loading || !stats) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#6c5ce7]" />
        <p className="text-sm text-muted-foreground">Carregando métricas e estatísticas...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          📊 Relatórios e Indicadores
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Acompanhe o faturamento, produtos campeões e indicadores de conversão da operação.
        </p>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Ticket Médio</CardTitle>
            <DollarSign className="w-4 h-4 text-[#6c5ce7]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatBRL(stats.avgTicket)}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Média por pedido concluído</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Taxa de Entrega Média</CardTitle>
            <TrendingUp className="w-4 h-4 text-[#6c5ce7]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatBRL(stats.avgDeliveryFee)}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Média cobrada de frete</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Horário de Pico</CardTitle>
            <Clock className="w-4 h-4 text-[#6c5ce7]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.peakHour}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Faixa horária com mais pedidos</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">Pedidos Efetuados</CardTitle>
            <ShoppingBag className="w-4 h-4 text-[#6c5ce7]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.ordersCount}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Pedidos registrados (30 dias)</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#6c5ce7]" />
              Volume de Pedidos (Últimos 7 dias)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center p-6">
            {renderBarChart(stats.dailySeries.map((s) => ({ date: s.date, count: s.count })))}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#6c5ce7]" />
              Faturamento Diário (Últimos 7 dias)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center p-6">
            {renderLineChart(stats.dailySeries.map((s) => ({ date: s.date, revenue: s.revenue })))}
          </CardContent>
        </Card>
      </div>

      {/* Top Sold Products */}
      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-[#6c5ce7]" />
            Ranking: Produtos Mais Vendidos
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border">
            {stats.mostSoldProducts.map((prod, index) => {
              const maxQty = Math.max(...stats.mostSoldProducts.map((p) => p.quantity), 1)
              const pct = (prod.quantity / maxQty) * 100

              return (
                <div key={index} className="flex items-center justify-between p-4 text-sm hover:bg-muted/10">
                  <div className="flex items-center gap-3 w-1/3 min-w-0">
                    <span className="font-bold text-muted-foreground w-4">{index + 1}</span>
                    <span className="font-semibold truncate text-foreground flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      {prod.name}
                    </span>
                  </div>
                  {/* Progress bar visual indicator */}
                  <div className="flex-1 max-w-xs mx-4 bg-muted h-2 rounded-full overflow-hidden hidden md:block">
                    <div className="bg-[#6c5ce7] h-full rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center gap-6 font-medium text-right">
                    <span>{prod.quantity} unidades</span>
                    <span className="font-bold text-foreground w-20">{formatBRL(prod.revenue)}</span>
                  </div>
                </div>
              )
            })}
            {stats.mostSoldProducts.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8">Nenhum produto vendido no período.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
