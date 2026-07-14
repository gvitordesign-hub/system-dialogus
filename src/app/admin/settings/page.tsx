'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Sliders, Key, Shield, Info } from 'lucide-react'
import { toast } from 'sonner'

export default function AdminSettingsPage() {
  const [maxContacts, setMaxContacts] = useState('50000')
  const [maxMembers, setMaxMembers] = useState('20')
  const [globalWebhook, setGlobalWebhook] = useState('https://app.wacrm.com/api/v1/webhooks')
  
  const [aiEnabled, setAiEnabled] = useState(true)
  const [flowsEnabled, setFlowsEnabled] = useState(true)
  const [broadcastEnabled, setBroadcastEnabled] = useState(true)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    toast.success('Configurações globais salvas com sucesso!')
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Configurações Gerais</h2>
        <p className="text-muted-foreground">
          Gerencie limites globais de recursos, controle recursos Beta e configure integrações gerais do sistema.
        </p>
      </div>

      <form onSubmit={handleSave} className="grid gap-6 md:grid-cols-2">
        {/* Resource Limits */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sliders className="h-5 w-5 text-indigo-500" />
              Limites de Locação (SaaS)
            </CardTitle>
            <CardDescription>
              Valores padrão atribuídos a novas contas criadas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="maxContacts">Limite Máximo de Contatos</Label>
              <Input 
                id="maxContacts" 
                type="number" 
                value={maxContacts} 
                onChange={(e) => setMaxContacts(e.target.value)} 
              />
              <span className="text-xs text-muted-foreground">Bloqueia novos cadastros caso o limite seja atingido.</span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxMembers">Limite Máximo de Membros na Equipe</Label>
              <Input 
                id="maxMembers" 
                type="number" 
                value={maxMembers} 
                onChange={(e) => setMaxMembers(e.target.value)} 
              />
              <span className="text-xs text-muted-foreground">Máximo de agentes adicionais vinculados à mesma conta.</span>
            </div>
          </CardContent>
        </Card>

        {/* Global Integrations */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Key className="h-5 w-5 text-indigo-500" />
              Chaves do Sistema
            </CardTitle>
            <CardDescription>
              Configuração geral de webhooks e segurança de criptografia.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="globalWebhook">Webhook Global de Auditoria</Label>
              <Input 
                id="globalWebhook" 
                placeholder="https://" 
                value={globalWebhook} 
                onChange={(e) => setGlobalWebhook(e.target.value)} 
              />
              <span className="text-xs text-muted-foreground">Endpoint acionado para auditar eventos críticos de sistema.</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/40 rounded-lg border">
              <div className="flex gap-2">
                <Shield className="h-4 w-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Criptografia AES-256-GCM</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">As chaves de API do WhatsApp estão encriptadas em repouso no banco.</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Feature Flags */}
        <Card className="col-span-1 md:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Recursos Ativos no Sistema</CardTitle>
            <CardDescription>
              Habilite ou desabilite módulos e recursos para todas as instâncias e clientes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Respostas Inteligentes com IA (OpenRouter)</Label>
                <p className="text-xs text-muted-foreground">Permite que as contas usem o Agente de IA para responder clientes automaticamente.</p>
              </div>
              <Switch checked={aiEnabled} onCheckedChange={setAiEnabled} />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Criador de Fluxos (No-code Flows)</Label>
                <p className="text-xs text-muted-foreground">Permite criar fluxos de resposta dinâmicos usando diagramas interativos do xyflow.</p>
              </div>
              <Switch checked={flowsEnabled} onCheckedChange={setFlowsEnabled} />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Disparo em Massa (Broadcasts)</Label>
                <p className="text-xs text-muted-foreground">Habilita campanhas de marketing enviando modelos de mensagens da Meta aprovados.</p>
              </div>
              <Switch checked={broadcastEnabled} onCheckedChange={setBroadcastEnabled} />
            </div>

            <div className="flex justify-end pt-4 border-t">
              <Button type="submit">Salvar Configurações</Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
