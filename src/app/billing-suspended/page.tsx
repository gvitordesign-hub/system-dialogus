'use client'

import React from 'react'
import { AlertTriangle, CreditCard, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

export default function BillingSuspendedPage() {
  const supabase = createClient()

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center">
      <div className="max-w-md w-full space-y-6 bg-card p-8 rounded-xl border shadow-lg">
        {/* Suspended Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/20 text-red-600">
          <AlertTriangle className="h-10 w-10" />
        </div>

        {/* Text Details */}
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">Acesso Suspenso</h2>
          <p className="text-sm text-muted-foreground">
            A assinatura da sua conta no **Dialogu** encontra-se pendente ou suspensa. 
            Por favor, regularize sua situação financeira para reativar o acesso ao CRM.
          </p>
        </div>

        {/* Info Box */}
        <div className="p-4 rounded-lg bg-muted/50 border space-y-2 text-left text-xs">
          <div className="flex items-center gap-2 font-semibold">
            <CreditCard className="h-4 w-4 text-primary" />
            <span>Regularização Financeira</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            Se você for o administrador da conta, por favor entre em contato com o suporte financeiro 
            ou acesse a área de fatura do Stripe para atualizar seu método de pagamento.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 pt-2">
          <Button 
            className="w-full flex items-center justify-center gap-2"
            onClick={() => window.open('mailto:financeiro@dialogu.app')}
          >
            <Mail className="h-4 w-4" />
            Falar com Financeiro
          </Button>
          <Button 
            variant="outline" 
            className="w-full"
            onClick={handleLogout}
          >
            Sair da Conta
          </Button>
        </div>
      </div>
    </div>
  )
}
