'use client'

import { useState, useEffect, useCallback } from 'react'
import { LayoutGrid, List, RefreshCw, ClipboardList, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { OrderKanban } from '@/components/orders/order-kanban'
import { OrderListView } from '@/components/orders/order-list-view'
import type { Order } from '@/types'

export default function OrdersPage() {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [dateFilter, setDateFilter] = useState<'today' | '24h' | 'all'>('today')
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  // Carrega os pedidos da API
  const loadOrders = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/delivery/orders?date=${dateFilter}`, { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setOrders((data.orders as Order[]) ?? [])
      } else {
        toast.error(data.error ?? 'Erro ao carregar pedidos.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao carregar pedidos.')
    } finally {
      setLoading(false)
    }
  }, [dateFilter])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  // Contagem de pedidos com status 'new'
  const newOrdersCount = orders.filter((o) => o.status === 'new').length

  return (
    <div className="space-y-6 h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              📋 Pedidos
            </h1>
            {newOrdersCount > 0 && (
              <Badge className="bg-red-500 hover:bg-red-600 text-white font-bold animate-pulse">
                {newOrdersCount} novos
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie e acompanhe o andamento dos pedidos recebidos pelo WhatsApp.
          </p>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto">
          {/* Filtros de data */}
          <div className="flex items-center rounded-lg border bg-card p-0.5 shadow-sm text-xs font-semibold">
            <button
              onClick={() => setDateFilter('today')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                dateFilter === 'today'
                  ? 'bg-[#6c5ce7] text-white'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Hoje
            </button>
            <button
              onClick={() => setDateFilter('24h')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                dateFilter === '24h'
                  ? 'bg-[#6c5ce7] text-white'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Últimas 24h
            </button>
            <button
              onClick={() => setDateFilter('all')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                dateFilter === 'all'
                  ? 'bg-[#6c5ce7] text-white'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Tudo
            </button>
          </div>

          {/* Toggle de Visualização */}
          <div className="flex items-center rounded-lg border bg-card p-0.5 shadow-sm">
            <Button
              variant="ghost"
              size="icon"
              className={`w-8 h-8 rounded-md ${viewMode === 'kanban' ? 'bg-[#6c5ce7]/10 text-[#6c5ce7]' : ''}`}
              onClick={() => setViewMode('kanban')}
            >
              <LayoutGrid className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={`w-8 h-8 rounded-md ${viewMode === 'list' ? 'bg-[#6c5ce7]/10 text-[#6c5ce7]' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List className="w-4 h-4" />
            </Button>
          </div>

          {/* Botão Atualizar */}
          <Button variant="outline" size="icon" className="w-8 h-8" onClick={() => void loadOrders()}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0">
        {loading && orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-[#6c5ce7]" />
            <p className="text-sm text-muted-foreground">Buscando pedidos...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 border border-dashed rounded-xl bg-card text-center">
            <ClipboardList className="w-12 h-12 text-muted-foreground/60 mb-4" />
            <h3 className="font-semibold text-lg">Nenhum pedido encontrado</h3>
            <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
              Nenhum pedido foi recebido no período selecionado ou os pedidos existentes estão cancelados/finalizados.
            </p>
            <Button variant="outline" className="border-[#6c5ce7] text-[#6c5ce7] hover:bg-[#6c5ce7]/10" onClick={() => void loadOrders()}>
              Sincronizar Agora
            </Button>
          </div>
        ) : viewMode === 'kanban' ? (
          <OrderKanban orders={orders} onOrderUpdated={() => void loadOrders()} />
        ) : (
          <OrderListView orders={orders} onOrderUpdated={() => void loadOrders()} />
        )}
      </div>
    </div>
  )
}
