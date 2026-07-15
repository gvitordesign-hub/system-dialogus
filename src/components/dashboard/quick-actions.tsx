"use client"

import Link from 'next/link'
import { ArrowRight, UserPlus, Briefcase, Radio, Zap } from 'lucide-react'
import type { ComponentType } from 'react'

import { useTranslations } from 'next-intl'

// Quick-action shortcuts. Each navigates to the page that owns the
// relevant "create" flow. We deliberately don't try to auto-open any
// modal on the target page — that'd require touching those pages,
// which is out of scope here.
interface Action {
  labelKey: string
  descKey: string
  href: string
  icon: ComponentType<{ className?: string }>
  iconBg: string
  iconColor: string
}

const ACTIONS: Action[] = [
  {
    labelKey: 'newContact',
    descKey: 'newContactDesc',
    href: '/contacts',
    icon: UserPlus,
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
  },
  {
    labelKey: 'newDeal',
    descKey: 'newDealDesc',
    href: '/pipelines',
    icon: Briefcase,
    iconBg: 'bg-blue-500/10',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    labelKey: 'newBroadcast',
    descKey: 'newBroadcastDesc',
    href: '/broadcasts/new',
    icon: Radio,
    iconBg: 'bg-amber-500/10',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    labelKey: 'newAutomation',
    descKey: 'newAutomationDesc',
    href: '/automations/new',
    icon: Zap,
    iconBg: 'bg-emerald-500/10',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
]

export function QuickActions() {
  const t = useTranslations('Dashboard.quickActions')

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {ACTIONS.map((a) => {
        const Icon = a.icon
        return (
          <Link
            key={a.href}
            href={a.href}
            className="group flex items-center gap-4 rounded-2xl border border-border/60 bg-card px-5 py-4 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${a.iconBg} ${a.iconColor} transition-transform duration-200 group-hover:scale-110`}>
              <Icon className="h-5 w-5 stroke-[1.75]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">{t(a.labelKey as string)}</p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{t(a.descKey as string)}</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
          </Link>
        )
      })}
    </div>
  )
}
