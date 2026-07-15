'use client'

import React, { useState, useEffect } from 'react'
import { Check, ShieldAlert, Palette, Building2, Link2, Save, Trash2, Eye } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { THEMES, type ThemeId } from '@/lib/themes'

export function BrandingPanel() {
  const { accountRole, refreshBranding } = useAuth()
  
  const [brandName, setBrandName] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [accentTheme, setAccentTheme] = useState<ThemeId>('violet')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const isEditable = accountRole === 'owner' || accountRole === 'admin'

  // 1. Fetch current branding configuration from custom API
  useEffect(() => {
    async function fetchBranding() {
      try {
        const res = await fetch('/api/account/branding')
        if (res.ok) {
          const data = await res.json()
          if (data.branding) {
            setBrandName(data.branding.brand_name || '')
            setLogoUrl(data.branding.logo_url || '')
            setAccentTheme((data.branding.accent_theme as ThemeId) || 'violet')
          }
        }
      } catch (err) {
        console.error('Error fetching branding data:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchBranding()
  }, [])

  // 2. Submit PATCH updates to custom API
  const handleSave = async (themeToSave?: ThemeId) => {
    if (!isEditable) {
      toast.error('Você não tem permissão para alterar as configurações de marca.')
      return
    }

    const selectedTheme = themeToSave || accentTheme

    try {
      setSaving(true)
      const response = await fetch('/api/account/branding', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          brand_name: brandName,
          accent_theme: selectedTheme,
          logo_url: logoUrl || null
        })
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao salvar alterações.')
      }

      await refreshBranding()
      
      // Update local storage for mock testing immediately
      const isMockMode = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('mock')
      if (isMockMode && typeof window !== 'undefined') {
        const mockBranding = {
          account_id: 'a1',
          brand_name: brandName || 'GVitor Sistemas',
          accent_theme: selectedTheme,
          logo_url: logoUrl || null
        }
        localStorage.setItem('mock:account_branding', JSON.stringify(mockBranding))
      }

      toast.success('Configurações de marca atualizadas!')
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar configurações.')
    } finally {
      setSaving(false)
    }
  }

  // Handle color change immediately
  const handleThemeChange = async (themeId: ThemeId) => {
    setAccentTheme(themeId)
    await handleSave(themeId)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-muted-foreground animate-pulse">
        Carregando configurações de marca...
      </div>
    )
  }

  return (
    <section className="max-w-3xl animate-in fade-in-50 duration-200 space-y-6">
      {/* HEADER */}
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Personalizar Marca</h2>
        <p className="text-sm text-muted-foreground">
          Customize a aparência do seu CRM para seus clientes e equipe.
        </p>
      </div>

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

      {/* SEÇÃO NOME DO CRM */}
      <Card className="shadow-sm border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Nome do seu CRM</CardTitle>
          <CardDescription>Defina o título exibido na aba do navegador e no cabeçalho do sistema.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="brandName">Nome</Label>
            <div className="relative">
              <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="brandName"
                placeholder="dialogu."
                className="pl-9 focus-visible:ring-primary"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                disabled={!isEditable || saving}
              />
            </div>
            {brandName.trim() && (
              <p className="text-xs font-medium text-primary/80 mt-1.5 flex items-center gap-1.5 bg-primary/5 px-2.5 py-1 rounded w-fit">
                <Eye className="h-3.5 w-3.5" />
                Você está usando: <span className="font-bold">{brandName}</span>
              </p>
            )}
          </div>
          {isEditable && (
            <div className="flex justify-end pt-2">
              <Button onClick={() => handleSave()} disabled={saving} className="flex items-center gap-2">
                <Save className="h-4 w-4" />
                {saving ? 'Salvando...' : 'Salvar Nome'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* SEÇÃO COR DE DESTAQUE */}
      <Card className="shadow-sm border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Cor de Destaque</CardTitle>
          <CardDescription>Escolha o tom de destaque para os botões, links e marcadores ativos.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEMES.map((themeObj) => {
              const isActive = themeObj.id === accentTheme
              // Color bubble preview mapping
              let bubbleBg = 'bg-violet-600'
              if (themeObj.id === 'emerald') bubbleBg = 'bg-emerald-600'
              if (themeObj.id === 'cobalt') bubbleBg = 'bg-blue-600'
              if (themeObj.id === 'amber') bubbleBg = 'bg-amber-500'
              if (themeObj.id === 'rose') bubbleBg = 'bg-rose-500'

              return (
                <button
                  key={themeObj.id}
                  type="button"
                  onClick={() => isEditable && handleThemeChange(themeObj.id)}
                  disabled={!isEditable || saving}
                  className={cn(
                    "flex items-center justify-between p-3.5 rounded-lg border text-left transition-all",
                    isActive
                      ? "border-primary bg-primary/5 ring-1 ring-primary font-semibold"
                      : "border-border hover:bg-muted/50 text-foreground",
                    (!isEditable || saving) && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className={cn("size-3.5 rounded-full border border-black/10 shrink-0", bubbleBg)} />
                    <span className="text-sm">{themeObj.name}</span>
                  </div>
                  {isActive && <Check className="size-4 text-primary shrink-0" />}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* SEÇÃO LOGO (URL) */}
      <Card className="shadow-sm border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Logotipo da Organização</CardTitle>
          <CardDescription>Forneça a URL de um logotipo personalizado para exibir no topo da barra lateral.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="logoUrl">Endereço da Imagem (URL)</Label>
            <div className="relative">
              <Link2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="logoUrl"
                type="url"
                placeholder="Ex: https://dialogu.app/logo.png"
                className="pl-9 focus-visible:ring-primary"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                disabled={!isEditable || saving}
              />
            </div>
          </div>

          {logoUrl && (
            <div className="p-4 bg-muted/30 border rounded-lg flex items-center justify-between gap-4 animate-in slide-in-from-top-4 duration-150">
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground font-semibold">Preview:</span>
                <div className="size-10 rounded border bg-background flex items-center justify-center p-1.5 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoUrl} alt="Preview Logo" className="max-h-full max-w-full object-contain" />
                </div>
              </div>
              {isEditable && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLogoUrl('')
                    toast.info('Logo removida da caixa de texto. Lembre de clicar em Salvar.')
                  }}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="size-4 mr-1.5" />
                  Limpar Logo
                </Button>
              )}
            </div>
          )}

          {isEditable && (
            <div className="flex justify-end pt-2">
              <Button onClick={() => handleSave()} disabled={saving} className="flex items-center gap-2">
                <Save className="h-4 w-4" />
                {saving ? 'Salvando...' : 'Salvar Logo'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
