'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/hooks/use-auth'

export function OrderNotifications() {
  const { account } = useAuth()

  useEffect(() => {
    if (!account?.id) return

    const supabase = createClient()

    // Configura inscrição em tempo real para novos registros na tabela orders
    const channel = supabase
      .channel('orders-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: `account_id=eq.${account.id}`,
        },
        async (payload: any) => {
          const newOrder = payload.new as any

          // Toca o som de notificação
          playNotificationSound()

          // Busca detalhes do pedido (contato e endereço/bairro) de forma assíncrona
          let contactName = 'Cliente'
          let neighborhood = ''
          try {
            const res = await fetch(`/api/delivery/orders/${newOrder.id}`)
            const data = await res.json()
            if (res.ok && data.order) {
              contactName = data.order.contact?.name || 'Cliente'
              neighborhood = data.order.delivery_neighborhood || ''
            }
          } catch (e) {
            console.error('[Notifications] Falha ao carregar detalhes do novo pedido:', e)
          }

          const totalBRL = new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL',
          }).format(newOrder.total_cents / 100)

          // Exibe a notificação sonner personalizada na tela
          toast.success(`🆕 Novo pedido de ${contactName}`, {
            description: `${totalBRL} — ${neighborhood || 'Endereço não informado'}`,
            action: {
              label: 'Ver',
              onClick: () => {
                window.location.href = '/orders'
              },
            },
            duration: 10000,
          })
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [account?.id])

  return null
}

// Sintetizador de áudio via Web Audio API para emitir um beep de notificação
function playNotificationSound() {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioContext) return

    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.frequency.value = 880 // Nota Lá (A5)
    osc.type = 'sine'
    
    // Configura envelope de som
    gain.gain.setValueAtTime(0.3, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)

    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.6)
  } catch (e) {
    console.error('[Web Audio API] Falha ao reproduzir som de notificação:', e)
  }
}
