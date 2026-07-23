'use client'

import { useState, useEffect } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { FileText, Clock, MapPin, AlertTriangle } from 'lucide-react'
import type { Order } from '@/types'

interface OrderCardProps {
  order: Order
  onClick: () => void
}

export function OrderCard({ order, onClick }: OrderCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: order.id,
  })

  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    const timer = requestAnimationFrame(() => setNow(Date.now()))
    return () => cancelAnimationFrame(timer)
  }, [])

  // Calcula o tempo relativo decorrido
  const getRelativeTime = (isoString: string) => {
    if (!now) return 'agora'
    const elapsedMs = now - new Date(isoString).getTime()
    const mins = Math.floor(elapsedMs / 60000)
    if (mins < 1) return 'agora'
    if (mins < 60) return `há ${mins} min`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `há ${hrs}h`
    const days = Math.floor(hrs / 24)
    return `há ${days}d`
  }

  // Verifica se o pedido está pendente há mais de 15 minutos no status 'new'
  const isOverdueNew = () => {
    if (order.status !== 'new' || !now) return false
    const elapsedMs = now - new Date(order.created_at).getTime()
    return elapsedMs > 15 * 60 * 1000 // 15 minutos
  }

  // Gera o resumo de itens (ex: "2x Pizza Calabresa, 1x Coca-Cola")
  const getItemsSummary = () => {
    return (order.items ?? [])
      .map((item) => `${item.quantity}x ${item.item_name}`)
      .join(', ')
  }

  const formatBRL = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  }

  const style = {
    transform: transform ? CSS.Translate.toString(transform) : undefined,
    opacity: isDragging ? 0.3 : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`group relative p-4 rounded-xl border border-border bg-card shadow-sm cursor-grab active:cursor-grabbing hover:border-[#6c5ce7] hover:shadow-md transition-all duration-200`}
    >
      <div className="flex flex-col space-y-2.5">
        {/* Top Section */}
        <div className="flex justify-between items-start gap-2">
          <span className="font-bold text-sm text-foreground line-clamp-1">
            {order.customer_name || order.contact?.name || 'Cliente'}
          </span>
          <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
            {getRelativeTime(order.created_at)}
          </span>
        </div>

        {/* Items Summary */}
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {getItemsSummary() || 'Nenhum item adicionado'}
        </p>

        {/* Bottom Section */}
        <div className="flex justify-between items-center pt-2 border-t border-muted">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {order.delivery_address || order.delivery_neighborhood ? (
              <span className="flex items-center gap-0.5 max-w-[130px] line-clamp-1">
                <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                {order.delivery_address || order.delivery_neighborhood}
              </span>
            ) : (
              <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">Retirada</span>
            )}
          </div>
          <span className="font-bold text-xs text-foreground">
            {formatBRL(order.total_cents)}
          </span>
        </div>

        {/* Badges / Indicators */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {order.notes && (
            <BadgeWithTooltip icon={<FileText className="w-3 h-3 text-amber-500" />} text="Observação" />
          )}
          {isOverdueNew() && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/10 text-red-600 border border-red-500/20 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Pendente &gt; 15m
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function BadgeWithTooltip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground">
      {icon}
      {text}
    </span>
  )
}
