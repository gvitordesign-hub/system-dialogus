'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2, Plus, Trash2, Pencil, Bot, Clock, MapPin, Building, ToggleLeft, ToggleRight, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { DeliveryArea, BusinessHours, Account, AgentConfig } from '@/types'

const DEFAULT_MODELS = [
  { id: 'meta-llama/llama-3-8b-instruct:free', name: 'Llama 3 8B Instruct (Free)' },
  { id: 'google/gemini-flash-1.5', name: 'Gemini 1.5 Flash' },
  { id: 'google/gemini-flash-2.0', name: 'Gemini 2.0 Flash' },
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini' },
  { id: 'anthropic/claude-3-haiku', name: 'Claude 3 Haiku' },
]

const DAYS_OF_WEEK = [
  { value: 1, label: 'Segunda-feira' },
  { value: 2, label: 'Terça-feira' },
  { value: 3, label: 'Quarta-feira' },
  { value: 4, label: 'Quinta-feira' },
  { value: 5, label: 'Sexta-feira' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
]

export function DeliverySettings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Dados da API
  const [areas, setAreas] = useState<DeliveryArea[]>([])
  const [businessHours, setBusinessHours] = useState<BusinessHours[]>([])
  const [account, setAccount] = useState<Account | null>(null)
  const [agentConfig, setAgentConfig] = useState<AgentConfig | null>(null)

  // Tab 1: Agente State
  const [agentName, setAgentName] = useState('')
  const [agentEnabled, setAgentEnabled] = useState(false)
  const [agentModel, setAgentModel] = useState('openai/gpt-4o-mini')

  // Tab 2: Areas State & Modal
  const [areaDialogOpen, setAreaDialogOpen] = useState(false)
  const [editingArea, setEditingArea] = useState<Partial<DeliveryArea> | null>(null)
  const [areaName, setAreaName] = useState('')
  const [areaFee, setAreaFee] = useState('')
  const [areaMinOrder, setAreaMinOrder] = useState('')

  // Tab 3: Horarios State
  const [tempHours, setTempHours] = useState<BusinessHours[]>([])

  // Tab 4: Dados da Loja State
  const [storeName, setStoreName] = useState('')
  const [storePhone, setStorePhone] = useState('')
  const [storeAddress, setStoreAddress] = useState('')
  const [storeInstructions, setStoreInstructions] = useState('')
  const [storeDefaultFee, setStoreDefaultFee] = useState('')

  const loadSettings = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/delivery/settings')
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setAreas(data.delivery_areas ?? [])
        setBusinessHours(data.business_hours ?? [])
        setAccount(data.account ?? null)
        setAgentConfig(data.agent_config ?? null)

        // Inicializa states do Agente
        if (data.agent_config) {
          setAgentName(data.agent_config.agent_name ?? 'Ana')
          setAgentEnabled(data.agent_config.enabled ?? false)
          setAgentModel(data.agent_config.model_id ?? 'openai/gpt-4o-mini')
        } else {
          setAgentName('Ana')
          setAgentEnabled(false)
          setAgentModel('openai/gpt-4o-mini')
        }

        // Inicializa states dos Horários
        // Se a lista estiver vazia no banco, preenche com valores padrão
        const hoursList = data.business_hours ?? []
        const formattedHours = DAYS_OF_WEEK.map((day) => {
          const found = hoursList.find((h: any) => h.day_of_week === day.value)
          return found
            ? { ...found }
            : {
                day_of_week: day.value,
                open_time: '18:00:00',
                close_time: '23:00:00',
                is_closed: false,
              }
        })
        setTempHours(formattedHours)

        // Inicializa states dos Dados da Loja
        if (data.account) {
          setStoreName(data.account.name ?? '')
          setStorePhone(data.account.business_phone ?? '')
          setStoreAddress(data.account.business_address ?? '')
          setStoreInstructions(data.account.delivery_instructions ?? '')
          setStoreDefaultFee(((data.account.default_delivery_fee_cents ?? 0) / 100).toFixed(2).replace('.', ','))
        }
      } else {
        toast.error(data.error ?? 'Erro ao carregar configurações.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao carregar configurações.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  // Salvar Configurações do Agente
  const saveAgentConfig = async () => {
    if (!agentName.trim()) {
      toast.error('O nome do agente é obrigatório.')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/delivery/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_agent_name',
          data: {
            agent_name: agentName,
            enabled: agentEnabled,
            model_id: agentModel,
          },
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success('Configurações do agente salvas com sucesso!')
        setAgentConfig(data.agent_config)
      } else {
        toast.error(data.error ?? 'Erro ao salvar configurações do agente.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao salvar agente.')
    } finally {
      setSaving(false)
    }
  }

  // Salvar Dados da Loja
  const saveStoreData = async () => {
    if (!storeName.trim()) {
      toast.error('O nome do estabelecimento é obrigatório.')
      return
    }

    const defaultFeeFloat = parseFloat(storeDefaultFee.replace(',', '.'))
    if (isNaN(defaultFeeFloat) || defaultFeeFloat < 0) {
      toast.error('Taxa padrão inválida.')
      return
    }

    const defaultFeeCents = Math.round(defaultFeeFloat * 100)

    setSaving(true)
    try {
      const res = await fetch('/api/delivery/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_account',
          data: {
            name: storeName,
            business_phone: storePhone,
            business_address: storeAddress,
            delivery_instructions: storeInstructions,
            default_delivery_fee_cents: defaultFeeCents,
          },
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success('Dados do estabelecimento atualizados!')
        setAccount(data.account)
      } else {
        toast.error(data.error ?? 'Erro ao salvar dados da loja.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao salvar dados da loja.')
    } finally {
      setSaving(false)
    }
  }

  // Salvar Horários de Funcionamento
  const saveHours = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/delivery/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_hours',
          data: { hours: tempHours },
        }),
      })

      if (res.ok) {
        toast.success('Horários de funcionamento salvos!')
        await loadSettings()
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao salvar horários.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao salvar horários.')
    } finally {
      setSaving(false)
    }
  }

  const handleHourChange = (dayIndex: number, field: 'open_time' | 'close_time' | 'is_closed', value: any) => {
    setTempHours((prev) =>
      prev.map((h, idx) => {
        if (idx === dayIndex) {
          // Garante formato TIME (adiciona :00 se for HH:mm)
          let val = value
          if (field === 'open_time' || field === 'close_time') {
            if (val.length === 5) val = `${val}:00`
          }
          return { ...h, [field]: val }
        }
        return h
      })
    )
  }

  // Ações de Área de Entrega
  const openCreateArea = () => {
    setEditingArea(null)
    setAreaName('')
    setAreaFee('')
    setAreaMinOrder('')
    setAreaDialogOpen(true)
  }

  const openEditArea = (area: DeliveryArea) => {
    setEditingArea(area)
    setAreaName(area.name)
    setAreaFee((area.fee_cents / 100).toFixed(2).replace('.', ','))
    setAreaMinOrder((area.min_order_cents / 100).toFixed(2).replace('.', ','))
    setAreaDialogOpen(true)
  }

  const saveArea = async () => {
    if (!areaName.trim() || !areaFee.trim() || !areaMinOrder.trim()) {
      toast.error('Preencha todos os campos obrigatórios.')
      return
    }

    const feeFloat = parseFloat(areaFee.replace(',', '.'))
    const minOrderFloat = parseFloat(areaMinOrder.replace(',', '.'))

    if (isNaN(feeFloat) || feeFloat < 0 || isNaN(minOrderFloat) || minOrderFloat < 0) {
      toast.error('Valores monetários inválidos.')
      return
    }

    const feeCents = Math.round(feeFloat * 100)
    const minOrderCents = Math.round(minOrderFloat * 100)

    setSaving(true)
    try {
      const payload = editingArea
        ? {
            action: 'update_area',
            data: {
              id: editingArea.id,
              name: areaName,
              fee_cents: feeCents,
              min_order_cents: minOrderCents,
              is_active: editingArea.is_active ?? true,
            },
          }
        : {
            action: 'add_area',
            data: {
              name: areaName,
              fee_cents: feeCents,
              min_order_cents: minOrderCents,
            },
          }

      const res = await fetch('/api/delivery/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        toast.success(editingArea ? 'Área de entrega atualizada!' : 'Área de entrega adicionada!')
        setAreaDialogOpen(false)
        await loadSettings()
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao salvar área.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao salvar área.')
    } finally {
      setSaving(false)
    }
  }

  const deleteArea = async (id: string) => {
    if (!confirm('Deseja realmente excluir esta área de entrega?')) return

    try {
      const res = await fetch('/api/delivery/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_area', data: { id } }),
      })

      if (res.ok) {
        toast.success('Área excluída!')
        await loadSettings()
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao excluir área.')
      }
    } catch (err) {
      toast.error('Erro de conexão ao excluir área.')
    }
  }

  const toggleAreaActive = async (area: DeliveryArea, isActive: boolean) => {
    try {
      const res = await fetch('/api/delivery/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_area',
          data: { ...area, is_active: isActive },
        }),
      })

      if (res.ok) {
        toast.success(isActive ? 'Área ativada!' : 'Área desativada!')
        setAreas((prev) =>
          prev.map((a) => (a.id === area.id ? { ...a, is_active: isActive } : a))
        )
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error ?? 'Erro ao alterar status da área.')
      }
    } catch (err) {
      toast.error('Erro de conexão.')
    }
  }

  const formatBRL = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#6c5ce7]" />
        <p className="text-sm text-muted-foreground">Carregando configurações...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Configurações de Delivery</h2>
        <p className="text-sm text-muted-foreground">
          Gerencie o agente inteligente, áreas de entrega, horários e dados operacionais da loja.
        </p>
      </div>

      <Tabs defaultValue="agent" className="w-full">
        <TabsList className="grid w-full grid-cols-4 max-w-[600px] mb-6">
          <TabsTrigger value="agent" className="flex items-center gap-1">
            <Bot className="w-4 h-4" />
            🤖 Agente
          </TabsTrigger>
          <TabsTrigger value="areas" className="flex items-center gap-1">
            <MapPin className="w-4 h-4" />
            📍 Áreas
          </TabsTrigger>
          <TabsTrigger value="hours" className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            🕐 Horários
          </TabsTrigger>
          <TabsTrigger value="store" className="flex items-center gap-1">
            <Building className="w-4 h-4" />
            🏪 Loja
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: AGENTE IA */}
        <TabsContent value="agent">
          <Card>
            <CardHeader>
              <CardTitle>Configurações do Agente de Delivery</CardTitle>
              <CardDescription>
                Personalize o nome, modelo e status do seu atendente automatizado do WhatsApp.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                <div className="space-y-0.5">
                  <span className="font-semibold text-sm">Status do Agente Inteligente</span>
                  <p className="text-xs text-muted-foreground">
                    Quando ativo, o robô responderá de forma automática às mensagens recebidas.
                  </p>
                </div>
                <Switch
                  checked={agentEnabled}
                  onCheckedChange={setAgentEnabled}
                  className="data-[state=checked]:bg-[#6c5ce7]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Nome do Atendente (ex: Ana, João)</label>
                  <Input
                    placeholder="Ana"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    A IA usará este nome ao se apresentar no WhatsApp.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Modelo de Linguagem (LLM)</label>
                  <Select value={agentModel} onValueChange={(val) => setAgentModel(val ?? 'openai/gpt-4o-mini')}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DEFAULT_MODELS.map((model) => (
                        <SelectItem key={model.id} value={model.id}>
                          {model.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Define o poder de inteligência e o tempo de resposta do agente.
                  </p>
                </div>
              </div>

              {/* Preview Bubble */}
              <div className="space-y-2 border-t pt-4">
                <span className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                  Visualização da Apresentação
                </span>
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground p-3 rounded-lg max-w-[320px] rounded-tl-none border shadow-sm">
                    <p className="text-sm">
                      Olá! Eu sou a <b>{agentName || 'Ana'}</b>, atendente virtual do{' '}
                      <b>{storeName || account?.name || 'nosso estabelecimento'}</b>. 😊 Como posso ajudar você
                      hoje?
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t">
                <Button onClick={saveAgentConfig} disabled={saving} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Salvar Configurações do Agente
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ÁREAS DE ENTREGA */}
        <TabsContent value="areas">
          <Card>
            <CardHeader className="flex flex-row justify-between items-center">
              <div>
                <CardTitle>Áreas de Entrega & Taxas</CardTitle>
                <CardDescription>
                  Adicione bairros ou regiões com suas respectivas taxas de entrega e pedidos mínimos.
                </CardDescription>
              </div>
              <Button onClick={openCreateArea} size="sm" className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
                <Plus className="w-4 h-4 mr-2" />
                Nova Área
              </Button>
            </CardHeader>
            <CardContent>
              {areas.length === 0 ? (
                <div className="text-center p-8 border border-dashed rounded-lg">
                  <MapPin className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">Nenhuma área de entrega configurada ainda.</p>
                  <Button onClick={openCreateArea} variant="outline" className="mt-4">
                    Adicionar Primeira Área
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bairro/Região</TableHead>
                      <TableHead>Taxa de Entrega</TableHead>
                      <TableHead>Pedido Mínimo</TableHead>
                      <TableHead className="w-[100px]">Ativa</TableHead>
                      <TableHead className="w-[100px] text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {areas.map((area) => (
                      <TableRow key={area.id}>
                        <TableCell className="font-semibold">{area.name}</TableCell>
                        <TableCell>{formatBRL(area.fee_cents)}</TableCell>
                        <TableCell>{formatBRL(area.min_order_cents)}</TableCell>
                        <TableCell>
                          <Switch
                            checked={area.is_active}
                            onCheckedChange={(checked) => void toggleAreaActive(area, checked)}
                            className="data-[state=checked]:bg-[#6c5ce7]"
                          />
                        </TableCell>
                        <TableCell className="text-right flex justify-end gap-1">
                          <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => openEditArea(area)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="w-8 h-8 text-red-500 hover:text-red-600" onClick={() => void deleteArea(area.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: HORÁRIOS DE FUNCIONAMENTO */}
        <TabsContent value="hours">
          <Card>
            <CardHeader>
              <CardTitle>Horário de Funcionamento</CardTitle>
              <CardDescription>
                Configure os horários de abertura e fechamento por dia. O agente de IA avisará os clientes se estiver fechado.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dia</TableHead>
                    <TableHead className="w-[120px]">Fechado?</TableHead>
                    <TableHead>Horário Abertura</TableHead>
                    <TableHead>Horário Fechamento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tempHours.map((hour, idx) => {
                    const dayLabel = DAYS_OF_WEEK.find((d) => d.value === hour.day_of_week)?.label ?? ''
                    return (
                      <TableRow key={hour.day_of_week}>
                        <TableCell className="font-semibold">{dayLabel}</TableCell>
                        <TableCell>
                          <Switch
                            checked={hour.is_closed}
                            onCheckedChange={(checked) => handleHourChange(idx, 'is_closed', checked)}
                            className="data-[state=checked]:bg-destructive"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            disabled={hour.is_closed}
                            value={hour.open_time.slice(0, 5)}
                            onChange={(e) => handleHourChange(idx, 'open_time', e.target.value)}
                            className="w-32"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            disabled={hour.is_closed}
                            value={hour.close_time.slice(0, 5)}
                            onChange={(e) => handleHourChange(idx, 'close_time', e.target.value)}
                            className="w-32"
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              <div className="flex items-center gap-2 p-3 bg-[#6c5ce7]/10 text-xs text-[#6c5ce7] rounded-lg">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  <b>Nota:</b> Se não houver horários cadastrados ou configurados, o bot considerará que a loja funciona 24h.
                </span>
              </div>

              <div className="flex justify-end pt-4 border-t">
                <Button onClick={saveHours} disabled={saving} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Salvar Horários
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: DADOS DA LOJA */}
        <TabsContent value="store">
          <Card>
            <CardHeader>
              <CardTitle>Dados do Estabelecimento</CardTitle>
              <CardDescription>
                Configure os dados operacionais utilizados pela inteligência artificial para o cálculo e entrega.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Nome do Estabelecimento</label>
                  <Input
                    placeholder="Pizzaria do Mario"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Telefone de Contato</label>
                  <Input
                    placeholder="(11) 99999-9999"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                  />
                </div>

                <div className="space-y-2 col-span-1 md:col-span-2">
                  <label className="text-sm font-medium">Endereço Completo</label>
                  <Input
                    placeholder="Rua das Flores, 123 - Centro"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Taxa Padrão de Entrega (R$)</label>
                  <Input
                    placeholder="5,00"
                    value={storeDefaultFee}
                    onChange={(e) => setStoreDefaultFee(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Utilizada quando o endereço do cliente não se enquadrar em nenhum bairro cadastrado.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Instruções de Entrega / Regras Extras</label>
                <Textarea
                  placeholder="Ex: Entregas em prédios apenas na portaria. Aceitamos cartões e dinheiro. Tempo médio de entrega: 40 a 60 minutos."
                  value={storeInstructions}
                  onChange={(e) => setStoreInstructions(e.target.value)}
                  rows={4}
                />
                <p className="text-xs text-muted-foreground">
                  Instruções fornecidas ao agente IA para repassar aos clientes durante o fechamento.
                </p>
              </div>

              <div className="flex justify-end pt-4 border-t">
                <Button onClick={saveStoreData} disabled={saving} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Salvar Dados do Estabelecimento
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* DIALOG ÁREA DE ENTREGA */}
      <Dialog open={areaDialogOpen} onOpenChange={setAreaDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingArea ? 'Editar Área' : 'Nova Área de Entrega'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Nome do Bairro/Região</label>
              <Input
                placeholder="Ex: Centro, Bairro Novo, Jardim América"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Taxa (R$)</label>
                <Input
                  placeholder="Ex: 5,00"
                  value={areaFee}
                  onChange={(e) => setAreaFee(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Pedido Mínimo (R$)</label>
                <Input
                  placeholder="Ex: 30,00"
                  value={areaMinOrder}
                  onChange={(e) => setAreaMinOrder(e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAreaDialogOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={saveArea} disabled={saving} className="bg-[#6c5ce7] hover:bg-[#5b4cc4]">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar Área
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
