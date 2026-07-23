import React from 'react'
import { BrandingPanel } from '@/components/settings/branding-panel'

export const metadata = {
  title: 'Personalizar Marca — G7 MENU',
  description: 'Customize as configurações visuais, paleta de cores e logotipo da sua loja no G7 MENU.',
}

export default function SettingsBrandingPage() {
  return (
    <div className="w-full px-1 py-4">
      <BrandingPanel />
    </div>
  )
}
