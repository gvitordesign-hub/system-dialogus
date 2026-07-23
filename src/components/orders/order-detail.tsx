'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Clock,
  User,
  Phone,
  MapPin,
  CreditCard,
  FileText,
  CheckCircle2,
  ChefHat,
  Truck,
  Home,
  XCircle,
  MessageSquare,
  Loader2,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Order, OrderEvent, OrderStatus } from '@/types'

interface OrderDetailProps {
  order: Order | null
  isOpen: boolean
  onClose: () => void
  onOrderUpdated: () => void
}

export function OrderDetail({ order, isOpen, onClose, onOrderUpdated }: OrderDetailProps) {
  const router = useRouter()
  const [updating, setUpdating] = useState(false)
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false)

  if (!order) return null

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

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case 'delivery':
        return 'Pagar na Entrega'
      case 'money':
        return 'Dinheiro'
      case 'card':
        return 'Cartão (Débito/Crédito)'
      case 'pix':
        return 'PIX'
      default:
        return method
    }
  }

  // Ações de mudança de status
  const handleUpdateStatus = async (nextStatus: OrderStatus) => {
    setUpdating(true)
    try {
      const res = await fetch(`/api/delivery/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success(`Pedido atualizado para: ${nextStatus}`)
        onOrderUpdated()
        onClose()
      } else {
        toast.error(data.error ?? 'Erro ao atualizar o pedido.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao atualizar status.')
    } finally {
      setUpdating(false)
    }
  }

  const handleCancelOrder = async () => {
    setConfirmCancelOpen(false)
    await handleUpdateStatus('cancelled')
  }

  // Direciona para o Inbox com o contato selecionado
  const handleGoToChat = () => {
    onClose()
    router.push(`/inbox?contactId=${order.contact_id}`)
  }

  // Retorna o botão de ação principal correspondente ao status atual
  const renderActionButtons = () => {
    if (updating) {
      return (
        <Button disabled className="bg-[#6c5ce7]">
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Processando...
        </Button>
      )
    }

    const buttons = []

    if (order.status === 'new') {
      buttons.push(
        <Button
          key="confirm"
          onClick={() => void handleUpdateStatus('confirmed')}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          <CheckCircle2 className="w-4 h-4 mr-2" />
          Confirmar Pedido
        </Button>
      )
    } else if (order.status === 'confirmed') {
      buttons.push(
        <Button
          key="prepare"
          onClick={() => void handleUpdateStatus('preparing')}
          className="bg-amber-600 hover:bg-amber-700 text-white"
        >
          <ChefHat className="w-4 h-4 mr-2" />
          Iniciar Preparo
        </Button>
      )
    } else if (order.status === 'preparing') {
      buttons.push(
        <Button
          key="deliver"
          onClick={() => void handleUpdateStatus('out_for_delivery')}
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          <Truck className="w-4 h-4 mr-2" />
          Saída para Entrega
        </Button>
      )
    } else if (order.status === 'out_for_delivery') {
      buttons.push(
        <Button
          key="finish"
          onClick={() => void handleUpdateStatus('delivered')}
          className="bg-gray-600 hover:bg-gray-700 text-white"
        >
          <Home className="w-4 h-4 mr-2" />
          Entregue
        </Button>
      )
    }

    // Botão de Cancelar (para qualquer status não-final)
    if (order.status !== 'delivered' && order.status !== 'cancelled') {
      buttons.push(
        <Button
          key="cancel"
          variant="outline"
          onClick={() => setConfirmCancelOpen(true)}
          className="border-red-200 text-red-600 hover:bg-red-50"
        >
          <XCircle className="w-4 h-4 mr-2" />
          Cancelar Pedido
        </Button>
      )
    }

    return buttons
  }

  // Ícone correspondente ao evento
  const getEventIcon = (type: string) => {
    switch (type) {
      case 'created':
        return <PlusIcon />
      case 'status_change':
        return <CheckCircle2 className="w-4 h-4 text-[#6c5ce7]" />
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />
    }
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] flex flex-col p-0 overflow-hidden">
          {/* Header */}
          <DialogHeader className="p-6 pb-4 border-b flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-xl font-bold">
                Pedido de {order.contact?.name ?? 'Cliente Desconhecido'}
              </DialogTitle>
              {getStatusBadge(order.status)}
            </div>
          </DialogHeader>

          {/* Body with Tabs */}
          <div className="flex-1 overflow-y-auto p-6 pt-2">
            <Tabs defaultValue="details" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="details">📋 Detalhes</TabsTrigger>
                <TabsTrigger value="items">🛒 Itens</TabsTrigger>
                <TabsTrigger value="history">📜 Histórico</TabsTrigger>
              </TabsList>

              {/* Tab 1: Detalhes */}
              <TabsContent value="details" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 p-3 rounded-lg border bg-muted/20">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-[#6c5ce7]" />
                      Cliente
                    </span>
                    <p className="text-sm font-semibold">{order.contact?.name ?? 'Não informado'}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {order.contact?.phone ?? 'Não informado'}
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3 rounded-lg border bg-muted/20">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-[#6c5ce7]" />
                      Forma de Pagamento
                    </span>
                    <p className="text-sm font-semibold">{getPaymentMethodLabel(order.payment_method)}</p>
                    <p className="text-xs text-muted-foreground">
                      Total: {formatBRL(order.total_cents)}
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3 rounded-lg border bg-muted/20 col-span-1 md:col-span-2">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#6c5ce7]" />
                      Endereço de Entrega
                    </span>
                    <p className="text-sm font-medium">
                      {order.delivery_address || 'Não informado'}
                    </p>
                    {order.delivery_neighborhood && (
                      <p className="text-xs text-muted-foreground">
                        Bairro: {order.delivery_neighborhood} | Taxa de entrega:{' '}
                        {formatBRL(order.delivery_fee_cents)}
                      </p>
                    )}
                  </div>

                  {order.notes && (
                    <div className="space-y-1.5 p-3 rounded-lg border border-amber-100 bg-amber-500/5 col-span-1 md:col-span-2 flex items-start gap-2">
                      <FileText className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-xs font-semibold text-amber-800">
                          Observações do Pedido
                        </span>
                        <p className="text-sm text-amber-900 font-medium">{order.notes}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1 p-3 col-span-1 md:col-span-2 text-xs text-muted-foreground flex justify-between">
                    <span>
                      <b>Realizado em:</b> {new Date(order.created_at).toLocaleString('pt-BR')}
                    </span>
                    <span>
                      <b>Última atualização:</b> {new Date(order.updated_at).toLocaleString('pt-BR')}
                    </span>
                  </div>
                </div>
              </TabsContent>

              {/* Tab 2: Itens */}
              <TabsContent value="items">
                <div className="rounded-lg border overflow-hidden bg-card">
                  <Table>
                    <TableHeader className="bg-muted/55">
                      <TableRow>
                        <TableHead className="w-12 text-center">Qtd</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-right">Unitário</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(order.items ?? []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="text-center font-bold text-sm">
                            {item.quantity}x
                          </TableCell>
                          <TableCell className="font-semibold text-sm">
                            <div>{item.item_name}</div>
                            {item.notes && (
                              <div className="text-[10px] text-amber-600 font-medium">
                                Obs: {item.notes}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            {formatBRL(item.unit_price_cents)}
                          </TableCell>
                          <TableCell className="text-right font-bold text-sm">
                            {formatBRL(item.total_cents)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-muted/30 font-bold">
                        <TableCell colSpan={3} className="text-right text-sm">
                          Subtotal dos Itens
                        </TableCell>
                        <TableCell className="text-right text-sm">
                          {formatBRL(order.total_cents - order.delivery_fee_cents)}
                        </TableCell>
                      </TableRow>
                      <TableRow className="bg-muted/35 font-bold">
                        <TableCell colSpan={3} className="text-right text-sm">
                          Taxa de Entrega
                        </TableCell>
                        <TableCell className="text-right text-sm">
                          {formatBRL(order.delivery_fee_cents)}
                        </TableCell>
                      </TableRow>
                      <TableRow className="bg-[#6c5ce7]/5 text-[#6c5ce7] font-bold text-base border-t">
                        <TableCell colSpan={3} className="text-right">
                          Total Geral
                        </TableCell>
                        <TableCell className="text-right text-[#6c5ce7]">
                          {formatBRL(order.total_cents)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              {/* Tab 3: Histórico */}
              <TabsContent value="history" className="space-y-4">
                <div className="relative pl-6 space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-muted">
                  {(order.events ?? []).map((event: OrderEvent) => (
                    <div key={event.id} className="relative flex gap-3">
                      <div className="absolute -left-[20px] bg-background p-0.5 rounded-full ring-2 ring-background z-10">
                        {getEventIcon(event.event_type)}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-foreground">
                          {event.description}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(event.created_at).toLocaleTimeString('pt-BR')} —{' '}
                          {new Date(event.created_at).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                  ))}
                  {(order.events ?? []).length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Nenhum histórico disponível.
                    </p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Footer Actions */}
          <DialogFooter className="p-6 border-t flex flex-col sm:flex-row gap-2 justify-between items-center bg-muted/10">
            <Button
              variant="outline"
              onClick={handleGoToChat}
              className="border-[#6c5ce7] text-[#6c5ce7] hover:bg-[#6c5ce7]/10 w-full sm:w-auto"
            >
              <MessageSquare className="w-4 h-4 mr-2" />
              Conversar no WhatsApp
            </Button>
            <div className="flex gap-2 w-full sm:w-auto justify-end">
              {renderActionButtons()}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMAÇÃO DE CANCELAMENTO */}
      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Cancelar Pedido</DialogTitle>
          </DialogHeader>
          <div className="py-2 text-sm text-muted-foreground">
            Tem certeza que deseja cancelar este pedido? Esta ação alterará o status para Cancelado e não poderá ser desfeita.
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmCancelOpen(false)}>
              Não, voltar
            </Button>
            <Button onClick={() => void handleCancelOrder()} className="bg-red-600 hover:bg-red-700 text-white">
              Sim, cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function PlusIcon() {
  return (
    <span className="w-4 h-4 rounded-full bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold text-[10px]">
      ➕
    </span>
  )
}
