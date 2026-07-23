'use client'

import { useState, useMemo, useEffect } from 'react'
import { ArrowUpDown, MapPin, Clock, Eye } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { OrderDetail } from './order-detail'
import type { Order, OrderStatus } from '@/types'

interface OrderListViewProps {
  orders: Order[]
  onOrderUpdated: () => void
}

type SortField = 'client' | 'total' | 'date'
type SortOrder = 'asc' | 'desc'

export function OrderListView({ orders, onOrderUpdated }: OrderListViewProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [sortField, setSortField] = useState<SortField>('date')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    const timer = requestAnimationFrame(() => setNow(Date.now()))
    return () => cancelAnimationFrame(timer)
  }, [])

  const formatBRL = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  }

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'new':
        return <Badge className="bg-blue-500 hover:bg-blue-600 text-white">Novo</Badge>
      case 'confirmed':
        return <Badge className="bg-green-500 hover:bg-green-600 text-white">Confirmado</Badge>
      case 'preparing':
        return <Badge className="bg-amber-500 hover:bg-amber-600 text-white">Preparando</Badge>
      case 'out_for_delivery':
        return <Badge className="bg-purple-500 hover:bg-purple-600 text-white">Saiu para Entrega</Badge>
      case 'delivered':
        return <Badge className="bg-gray-500 hover:bg-gray-600 text-white">Entregue</Badge>
      case 'cancelled':
        return <Badge variant="destructive">Cancelado</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  const getRelativeTime = (isoString: string) => {
    if (!now) return 'agora'
    const elapsedMs = now - new Date(isoString).getTime()
    const mins = Math.floor(elapsedMs / 60000)
    if (mins < 1) return 'agora'
    if (mins < 60) return `${mins}m`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h`
    const days = Math.floor(hrs / 24)
    return `${days}d`
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortOrder('desc')
    }
  }

  // Ordenação dos pedidos
  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      let comparison = 0
      if (sortField === 'date') {
        comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      } else if (sortField === 'total') {
        comparison = a.total_cents - b.total_cents
      } else if (sortField === 'client') {
        const nameA = a.contact?.name ?? ''
        const nameB = b.contact?.name ?? ''
        comparison = nameA.localeCompare(nameB)
      }
      return sortOrder === 'asc' ? comparison : -comparison
    })
  }, [orders, sortField, sortOrder])

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/40">
          <TableRow>
            <TableHead className="cursor-pointer select-none" onClick={() => handleSort('client')}>
              <div className="flex items-center gap-1">
                Cliente
                <ArrowUpDown className="w-3.5 h-3.5" />
              </div>
            </TableHead>
            <TableHead>Itens</TableHead>
            <TableHead className="cursor-pointer select-none text-right" onClick={() => handleSort('total')}>
              <div className="flex items-center justify-end gap-1">
                Total
                <ArrowUpDown className="w-3.5 h-3.5" />
              </div>
            </TableHead>
            <TableHead>Endereço de Entrega</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="cursor-pointer select-none text-right" onClick={() => handleSort('date')}>
              <div className="flex items-center justify-end gap-1">
                Tempo
                <ArrowUpDown className="w-3.5 h-3.5" />
              </div>
            </TableHead>
            <TableHead className="w-12 text-center"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedOrders.map((order) => {
            const itemsSummary = (order.items ?? [])
              .map((item) => `${item.quantity}x ${item.item_name}`)
              .join(', ')

            return (
              <TableRow
                key={order.id}
                className="cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setSelectedOrder(order)}
              >
                <TableCell className="font-semibold text-sm">
                  <div>{order.contact?.name ?? 'Cliente Desconhecido'}</div>
                  <div className="text-xs text-muted-foreground font-normal">
                    {order.contact?.phone}
                  </div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-[240px] truncate">
                  {itemsSummary || 'Nenhum item'}
                </TableCell>
                <TableCell className="text-right font-bold text-sm">
                  {formatBRL(order.total_cents)}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {order.delivery_address ? (
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#6c5ce7] shrink-0" />
                      <span className="truncate max-w-[200px]">{order.delivery_address}</span>
                    </div>
                  ) : (
                    <span className="bg-muted px-2 py-0.5 rounded text-[10px] text-muted-foreground">Retirada</span>
                  )}
                </TableCell>
                <TableCell>{getStatusBadge(order.status)}</TableCell>
                <TableCell className="text-right text-xs text-muted-foreground">
                  <div className="flex items-center justify-end gap-1">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground/60" />
                    {getRelativeTime(order.created_at)}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <Button variant="ghost" size="icon" className="w-8 h-8 opacity-0 group-hover:opacity-100 lg:opacity-100">
                    <Eye className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </TableCell>
              </TableRow>
            )
          })}

          {sortedOrders.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                Nenhum pedido encontrado.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <OrderDetail
        order={selectedOrder}
        isOpen={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        onOrderUpdated={onOrderUpdated}
      />
    </div>
  )
}
