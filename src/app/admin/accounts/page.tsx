'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { 
  Building2, 
  Plus, 
  Search, 
  User, 
  Smartphone, 
  CheckCircle2, 
  AlertCircle, 
  Key, 
  Mail,
  Lock
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogClose
} from '@/components/ui/dialog'
import { toast } from 'sonner'

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<any[]>([])
  const [whatsappConfigs, setWhatsappConfigs] = useState<any[]>([])
  const [profiles, setProfiles] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  // Form states
  const [accountName, setAccountName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const supabase = createClient()

  const loadData = async () => {
    try {
      setLoading(true)
      // Read accounts
      const { data: accountsData } = await supabase.from('accounts').select('*')
      // Read whatsapp configs
      const { data: configsData } = await supabase.from('whatsapp_config').select('*')
      // Read profiles to find owners
      const { data: profilesData } = await supabase.from('profiles').select('*')

      setAccounts(accountsData || [])
      setWhatsappConfigs(configsData || [])
      setProfiles(profilesData || [])
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
      toast.error('Erro ao carregar lista de clientes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accountName || !ownerEmail || !ownerPassword) {
      toast.error('Preencha todos os campos obrigatórios.')
      return
    }

    try {
      setSubmitting(true)
      const response = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          accountName,
          ownerName,
          ownerEmail,
          ownerPassword
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao criar conta.')
      }

      // Sync mock client-side database if in mock mode
      const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY
      if (isMockMode && typeof window !== 'undefined') {
        const storedAccounts = JSON.parse(localStorage.getItem('mock:accounts') || '[]')
        storedAccounts.push(data.account)
        localStorage.setItem('mock:accounts', JSON.stringify(storedAccounts))

        const storedProfiles = JSON.parse(localStorage.getItem('mock:profiles') || '[]')
        storedProfiles.push({
          id: 'mock-prof-' + Math.random().toString(36).substring(2, 9),
          full_name: ownerName || ownerEmail,
          email: ownerEmail,
          account_id: data.account.id,
          account_role: 'owner',
          is_super_admin: false
        })
        localStorage.setItem('mock:profiles', JSON.stringify(storedProfiles))

        // Auto create a mock whatsapp_config for this client so they show in list
        const storedConfigs = JSON.parse(localStorage.getItem('mock:whatsapp_config') || '[]')
        storedConfigs.push({
          id: 'mock-wa-' + Math.random().toString(36).substring(2, 9),
          account_id: data.account.id,
          status: 'disconnected',
          phone_number_id: 'Nenhuma chave conectada',
          waba_id: '',
          access_token: '',
          verify_token: ''
        })
        localStorage.setItem('mock:whatsapp_config', JSON.stringify(storedConfigs))
      }

      toast.success('Cliente provisionado com sucesso!')
      setIsDialogOpen(false)
      
      // Clear form
      setAccountName('')
      setOwnerName('')
      setOwnerEmail('')
      setOwnerPassword('')
      
      // Reload
      loadData()
    } catch (err: any) {
      toast.error(err.message || 'Falha ao registrar cliente.')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredAccounts = accounts.filter((acc: any) => 
    acc.name.toLowerCase().includes(search.toLowerCase())
  )

  const getAccountOwner = (accountId: string) => {
    return profiles.find((p: any) => p.account_id === accountId && p.account_role === 'owner')
  }

  const getAccountConfig = (accountId: string) => {
    return whatsappConfigs.find((c: any) => c.account_id === accountId)
  }

  return (
    <div className="space-y-6">
      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Gestão de Clientes</h2>
          <p className="text-muted-foreground">
            Cadastre novas empresas (tenants), gerencie permissões e visualize chaves conectadas.
          </p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger
            render={
              <Button className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Novo Cliente
              </Button>
            }
          />
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Provisionar Nova Conta</DialogTitle>
              <DialogDescription>
                Crie um ambiente isolado com um administrador proprietário exclusivo.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="accountName">Nome da Empresa / Tenant *</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    id="accountName" 
                    placeholder="Ex: Minha Empresa Ltda" 
                    className="pl-9"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ownerName">Nome do Responsável</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    id="ownerName" 
                    placeholder="Ex: João da Silva" 
                    className="pl-9"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ownerEmail">Email do Proprietário *</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    id="ownerEmail" 
                    type="email" 
                    placeholder="admin@empresa.com" 
                    className="pl-9"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ownerPassword">Senha Temporária *</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    id="ownerPassword" 
                    type="password" 
                    placeholder="••••••••" 
                    className="pl-9"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <DialogFooter className="pt-4">
                <DialogClose
                  render={<Button type="button" variant="outline">Cancelar</Button>}
                />
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Criando...' : 'Criar Conta'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search Filter */}
      <div className="flex items-center max-w-md bg-card rounded-lg border px-3 py-2 shadow-sm">
        <Search className="h-4 w-4 text-muted-foreground mr-2" />
        <input 
          placeholder="Filtrar clientes por nome..." 
          className="bg-transparent border-0 outline-none text-sm w-full"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Main List */}
      {loading ? (
        <div className="flex py-12 justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : filteredAccounts.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg">Nenhum cliente cadastrado</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            Nenhuma conta de cliente corresponde aos critérios de pesquisa atuais.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredAccounts.map((acc: any) => {
            const owner = getAccountOwner(acc.id)
            const config = getAccountConfig(acc.id)
            
            return (
              <Card key={acc.id} className="shadow-sm border flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <Link href={`/admin/accounts/${acc.id}`} className="hover:text-primary transition-colors">
                        <CardTitle className="text-lg">{acc.name}</CardTitle>
                      </Link>
                      <CardDescription className="text-xs font-semibold font-mono text-muted-foreground mt-1 select-all">
                        ID: {acc.id}
                      </CardDescription>
                    </div>
                    <span className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500 flex items-center justify-center">
                      <Building2 className="h-4 w-4" />
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 flex-1">
                  {/* Owner Detail */}
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <div className="truncate">
                      <p className="font-medium leading-none">{owner?.full_name || 'Desconhecido'}</p>
                      <span className="text-xs text-muted-foreground">{owner?.email}</span>
                    </div>
                  </div>

                  {/* Channel Status */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/40">
                    <div className="flex items-center gap-2 truncate">
                      <Smartphone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <div className="truncate">
                        <p className="text-xs font-semibold leading-none">Chave WhatsApp</p>
                        <span className="text-[10px] text-muted-foreground truncate block max-w-[150px]">
                          ID: {config?.phone_number_id || 'Não configurada'}
                        </span>
                      </div>
                    </div>
                    {config?.status === 'connected' ? (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="h-3 w-3" />
                        Conectado
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/20 px-2 py-0.5 rounded-full">
                        <AlertCircle className="h-3 w-3" />
                        Desconectado
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t flex justify-end">
                    <Link href={`/admin/accounts/${acc.id}`}>
                      <Button variant="outline" size="sm" className="text-xs h-8">
                        Gerenciar Cliente
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
