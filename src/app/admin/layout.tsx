import React from 'react'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { checkSuperAdmin } from '@/lib/auth/admin-check'
import { 
  Building2, 
  LayoutDashboard, 
  Sliders, 
  ArrowLeft, 
  ShieldCheck, 
  Activity, 
  Settings as SettingsIcon 
} from 'lucide-react'

export const metadata = {
  title: 'WACRM - Super Admin Panel',
  robots: {
    index: false,
    follow: false,
  },
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const isAdmin = await checkSuperAdmin()
  if (!isAdmin) {
    redirect('/dashboard')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-card">
        {/* Header/Logo */}
        <div className="flex h-16 items-center px-6 border-b gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">WACRM</h1>
            <span className="text-xs text-muted-foreground font-semibold">Super Admin</span>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 px-4 py-4 overflow-y-auto">
          <Link
            href="/admin"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <LayoutDashboard className="h-4 w-4 text-muted-foreground" />
            Painel Geral
          </Link>
          <Link
            href="/admin/accounts"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <Building2 className="h-4 w-4 text-muted-foreground" />
            Clientes (Contas)
          </Link>
          <Link
            href="/admin/settings"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <SettingsIcon className="h-4 w-4 text-muted-foreground" />
            Configurações
          </Link>
        </nav>

        {/* Footer Link */}
        <div className="p-4 border-t">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-3 w-3" />
            Voltar ao App do Cliente
          </Link>
        </div>
      </aside>

      {/* Main content wrapper */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex h-16 items-center justify-between px-6 border-b bg-card">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-muted-foreground">Sistema Multi-Tenant</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-muted-foreground">Todos os serviços ativos</span>
            </div>
          </div>
        </header>

        {/* Content area */}
        <main className="flex-1 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/20 p-6 sm:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
