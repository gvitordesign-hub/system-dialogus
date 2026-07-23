import React from 'react'
import { DeliverySettings } from '@/components/settings/delivery-settings'

export const metadata = {
  title: 'Configurações de Delivery — DELIVERY',
  description: 'Gerencie as configurações operacionais de entrega, horários de funcionamento e dados da loja.',
}

export default function SettingsDeliveryPage() {
  return (
    <div className="w-full px-1 py-4">
      <DeliverySettings />
    </div>
  )
}
