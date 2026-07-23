'use client'

import { useState, useEffect } from 'react'
import { DndContext, useSensor, useSensors, PointerSensor, DragEndEvent } from '@dnd-kit/core'
import { useDroppable } from '@dnd-kit/core'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { OrderCard } from './order-card'
import { OrderDetail } from './order-detail'
import type { Order, OrderStatus } from '@/types'

interface OrderKanbanProps {
  orders: Order[]
  onOrderUpdated: () => void
}

interface ColumnMeta {
  id: OrderStatus
  title: string
  colorClass: string
}

const COLUMNS: ColumnMeta[] = [
  { id: 'new', title: '🆕 Novo', colorClass: 'bg-blue-500' },
  { id: 'confirmed', title: '✅ Confirmado', colorClass: 'bg-green-500' },
  { id: 'preparing', title: '🔪 Preparando', colorClass: 'bg-amber-500' },
  { id: 'out_for_delivery', title: '🚗 Saiu para Entrega', colorClass: 'bg-purple-500' },
  { id: 'delivered', title: '🏠 Entregue', colorClass: 'bg-gray-400' },
]

export function OrderKanban({ orders: initialOrders, onOrderUpdated }: OrderKanbanProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  // Sincroniza estado local com props quando os dados externos mudam
  useEffect(() => {
    setOrders(initialOrders)
  }, [initialOrders])

  // Sensor dnd-kit configurado para não quebrar cliques normais
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over) return

    const orderId = active.id as string
    const nextStatus = over.id as OrderStatus

    // Encontra o pedido arrastado
    const order = orders.find((o) => o.id === orderId)
    if (!order) return

    // Se soltou na mesma coluna, ignora
    if (order.status === nextStatus) return

    // Valida transições permitidas (mesma lógica da API)
    const allowedTransitions: Record<string, string[]> = {
      new: ['confirmed', 'cancelled'],
      confirmed: ['preparing', 'cancelled'],
      preparing: ['out_for_delivery', 'cancelled'],
      out_for_delivery: ['delivered', 'cancelled'],
      delivered: [],
      cancelled: [],
    }

    const currentStatus = order.status
    if (!allowedTransitions[currentStatus]?.includes(nextStatus)) {
      toast.error(`Não é permitido mover de '${currentStatus}' diretamente para '${nextStatus}'`)
      return
    }

    // Otimista: atualiza localmente antes de fazer o fetch
    const previousOrders = [...orders]
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    )

    try {
      const res = await fetch(`/api/delivery/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })

      if (!res.ok) {
        // Reverte se deu erro
        setOrders(previousOrders)
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao mover o pedido.')
      } else {
        toast.success(`Pedido movido para: ${nextStatus}`)
        onOrderUpdated()
      }
    } catch (err) {
      setOrders(previousOrders)
      toast.error('Erro de conexão ao mover o pedido.')
    }
  }

  return (
    <div className="h-full">
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4 h-full min-h-[75vh] select-none [scrollbar-width:thin]">
          {COLUMNS.map((col) => {
            const columnOrders = orders.filter((o) => o.status === col.id)
            return (
              <KanbanColumn
                key={col.id}
                column={col}
                orders={columnOrders}
                onCardClick={(order) => setSelectedOrder(order)}
              />
            )
          })}
        </div>
      </DndContext>

      <OrderDetail
        order={selectedOrder}
        isOpen={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        onOrderUpdated={onOrderUpdated}
      />
    </div>
  )
}

interface KanbanColumnProps {
  column: ColumnMeta
  orders: Order[]
  onCardClick: (order: Order) => void
}

function KanbanColumn({ column, orders, onCardClick }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  })

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col flex-1 min-w-[290px] max-w-[340px] rounded-xl border bg-muted/30 p-4 transition-all duration-200 ${
        isOver ? 'bg-[#6c5ce7]/5 border-[#6c5ce7] shadow-sm' : 'border-border'
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-center pb-3 border-b mb-4">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${column.colorClass}`} />
          <h3 className="font-bold text-sm text-foreground">{column.title}</h3>
        </div>
        <Badge variant="secondary" className="px-2 py-0.5 text-xs font-bold bg-muted-foreground/10 text-muted-foreground">
          {orders.length}
        </Badge>
      </div>

      {/* Cards List */}
      <div className="flex-1 flex flex-col gap-3 overflow-y-auto max-h-[68vh] [scrollbar-width:thin] pr-1">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} onClick={() => onCardClick(order)} />
        ))}
        {orders.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center border border-dashed rounded-xl p-8 text-center text-xs text-muted-foreground bg-card/40">
            Nenhum pedido
          </div>
        )}
      </div>
    </div>
  )
}
