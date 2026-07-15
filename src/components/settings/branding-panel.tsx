'use client'

import React, { useState, useEffect } from 'react'
import { Check, ShieldAlert, Palette, Building2, Link2, Save } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { SettingsPanelHead } from './settings-panel-head'
import { cn } from '@/lib/utils'
import { THEMES, type ThemeId } from '@/lib/themes'

export function BrandingPanel() {
  const { accountId, accountRole, branding, refreshBranding } = useAuth()
  
  const [brandName, setBrandName] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [accentTheme, setAccentTheme] = useState<ThemeId>('violet')
  const [saving, setSaving] = useState(false)

  const isEditable = accountRole === 'owner' || accountRole === 'admin'

  useEffect(() => {
    if (branding) {
      setBrandName(branding.brand_name || '')
      setLogoUrl(branding.logo_url || '')
      setAccentTheme((branding.accent_theme as ThemeId) || 'violet')
    }
  }, [branding])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isEditable) {
      toast.error('Você não tem permissão para alterar as configurações de marca.')
      return
    }

    if (!brandName.trim()) {
      toast.error('O nome da marca não pode ficar vazio.')
      return
    }

    try {
      setSaving(true)
      const supabase = createClient()
      
      const { error } = await supabase
        .from('account_branding')
        .upsert({
          account_id: accountId!,
          brand_name: brandName,
          logo_url: logoUrl || null,
          accent_theme: accentTheme,
          updated_at: new Date().toISOString()
        })

      if (error) throw error

      await refreshBranding()
      toast.success('Configurações de marca salvas com sucesso!')
    } catch (err: any) {
      console.error('Error saving branding details:', err)
      toast.error(err.message || 'Erro ao salvar branding.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="max-w-3xl animate-in fade-in-50 duration-200 space-y-6">
      <SettingsPanelHead
        title="Visual & Branding da Empresa"
        description="Personalize o visual do CRM para alinhar com a identidade visual da sua marca."
      />

      {/* Permission Warning */}
      {!isEditable && (
        <div className="flex gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-600 dark:text-amber-300">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Acesso Somente Leitura</p>
            <p className="mt-0.5 text-muted-foreground text-xs leading-relaxed">
              Apenas proprietários e administradores da conta podem alterar as configurações visuais e logotipo da empresa.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Fields */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="brandName">Nome Comercial (CRM Title) *</Label>
            <div className="relative">
              <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="brandName"
                placeholder="Ex: Dialogu CRM"
                className="pl-9"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                disabled={!isEditable || saving}
                required
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              Nome exibido no título do navegador, topo do menu lateral e painéis gerais.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="logoUrl">URL do Logotipo</Label>
            <div className="relative">
              <Link2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="logoUrl"
                type="url"
                placeholder="Ex: https://dialogu.app/logo.png"
                className="pl-9"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                disabled={!isEditable || saving}
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              Deixe vazio para usar o ícone padrão do Dialogu. Recomenda-se imagem quadrada (PNG/SVG) de 64x64px.
            </p>
          </div>
        </div>

        {/* Accent Color picker */}
        <div className="space-y-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Palette className="size-4 text-muted-foreground" />
            Cor de Destaque da Organização (Accent Color)
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEMES.map((themeObj) => (
              <ThemeCard
                key={themeObj.id}
                id={themeObj.id}
                name={themeObj.name}
                tagline={themeObj.tagline}
                swatch={themeObj.swatch}
                isActive={themeObj.id === accentTheme}
                onPick={() => {
                  if (isEditable) setAccentTheme(themeObj.id as ThemeId)
                }}
                disabled={!isEditable}
              />
            ))}
          </div>
        </div>

        {/* Action Button */}
        {isEditable && (
          <div className="flex justify-end pt-4 border-t">
            <Button type="submit" disabled={saving} className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </div>
        )}
      </form>
    </section>
  )
}

function ThemeCard({
  id,
  name,
  tagline,
  swatch,
  isActive,
  onPick,
  disabled,
}: {
  id: string
  name: string
  tagline: string
  swatch: string
  isActive: boolean
  onPick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-checked={isActive}
      className={cn(
        "flex flex-col items-start gap-2.5 rounded-lg border bg-card p-4 text-left transition-colors",
        isActive
          ? "border-primary ring-1 ring-primary"
          : "border-border hover:bg-muted/50",
        disabled && "opacity-60 cursor-not-allowed"
      )}
    >
      <div className="flex w-full items-center justify-between">
        <span className="font-semibold text-foreground text-sm">{name}</span>
        {isActive && <Check className="size-4 text-primary" />}
      </div>
      <p className="text-xs text-muted-foreground leading-normal shrink-0">{tagline}</p>
      
      {/* 3-color palette preview */}
      <div className="mt-1 flex gap-1.5">
        {swatch.split(" ").map((bg, idx) => (
          <span
            key={idx}
            className={cn("size-3 rounded-full border border-black/10 dark:border-white/10", bg)}
          />
        ))}
      </div>
    </button>
  )
}
