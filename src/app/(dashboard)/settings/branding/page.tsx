import React from 'react'
import { BrandingPanel } from '@/components/settings/branding-panel'

export const metadata = {
  title: 'Personalizar Marca — Dialogu',
  description: 'Customize as configurações visuais, paleta de cores e logotipo do seu CRM Dialogu.',
}

export default function SettingsBrandingPage() {
  return (
    <div className="w-full px-1 py-4">
      <BrandingPanel />
    </div>
  )
}
