import React from 'react'
import { MenuManager } from '@/components/settings/menu-manager'

export const metadata = {
  title: 'Cardápio — DELIVERY',
  description: 'Gerencie as categorias e itens do cardápio do seu estabelecimento.',
}

export default function SettingsMenuPage() {
  return (
    <div className="w-full px-1 py-4">
      <MenuManager />
    </div>
  )
}
