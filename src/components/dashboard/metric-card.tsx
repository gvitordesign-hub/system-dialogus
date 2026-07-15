import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import type { ComponentType } from 'react'
import { cn } from '@/lib/utils'

interface MetricCardProps {
  title: string
  /** Pre-formatted value for display (e.g. "42" or "$1,250"). */
  value: string
  icon: ComponentType<{ className?: string }>
  /**
   * Delta-mode secondary row: arrow + delta text. Omit when the metric
   * doesn't have a sensible comparison (e.g. total pipeline value).
   */
  delta?: {
    /** Positive / negative / zero drives arrow + color. */
    sign: number
    /** Pre-formatted delta, e.g. "+3 vs yesterday". */
    label: string
  }
  /** Used instead of `delta` when the metric has a static subtitle. */
  subtitle?: string
}

export function MetricCard({ title, value, icon: Icon, delta, subtitle }: MetricCardProps) {
  return (
    <div className="group rounded-2xl border border-border/60 bg-card p-6 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
          <Icon className="h-5 w-5 stroke-[1.75]" />
        </div>
      </div>
      <p className="mt-4 text-3xl font-semibold tabular-nums text-foreground leading-none">
        {value}
      </p>
      {delta ? <DeltaRow sign={delta.sign} label={delta.label} /> : subtitle ? (
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  )
}

function DeltaRow({ sign, label }: { sign: number; label: string }) {
  const isPositive = sign > 0
  const isNegative = sign < 0
  const tone =
    isPositive
      ? 'text-emerald-600 dark:text-emerald-400'
      : isNegative
      ? 'text-red-500 dark:text-red-400'
      : 'text-muted-foreground'
  const bgTone =
    isPositive
      ? 'bg-emerald-50 dark:bg-emerald-500/10'
      : isNegative
      ? 'bg-red-50 dark:bg-red-500/10'
      : 'bg-muted'
  const Arrow = isPositive ? ArrowUp : isNegative ? ArrowDown : Minus
  return (
    <div className={cn('mt-3 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold', tone, bgTone)}>
      <Arrow className="h-3 w-3" aria-hidden />
      <span className="tabular-nums">{label}</span>
    </div>
  )
}
