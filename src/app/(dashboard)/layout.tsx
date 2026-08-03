import React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { DashboardShell } from "./dashboard-shell"
import { createClient } from "@/lib/supabase/server"
import { loadAccountBranding } from "@/lib/branding/loader"

import { OrderNotifications } from "@/components/orders/order-notifications"

// Accent theme variables matching globals.css
const themeColors: Record<string, { primary: string; ring: string }> = {
  violet: { primary: '262.1 83.3% 57.8%', ring: '262.1 83.3% 57.8%' },
  emerald: { primary: '142.1 76.2% 36.3%', ring: '142.1 76.2% 36.3%' },
  cobalt: { primary: '221.2 83.2% 53.3%', ring: '221.2 83.2% 53.3%' },
  amber: { primary: '37.9 97.2% 53.9%', ring: '37.9 97.2% 53.9%' },
  rose: { primary: '346.8 77.2% 49.8%', ring: '346.8 77.2% 49.8%' }
}


export async function generateMetadata(): Promise<Metadata> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  let brandName = "G7 MENU"
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('account_id')
      .eq('user_id', user.id)
      .maybeSingle()
    if (profile?.account_id) {
      const branding = await loadAccountBranding(profile.account_id)
      if (branding) {
        brandName = branding.brandName
      }
    }
  }

  return {
    title: {
      default: brandName,
      template: `%s | ${brandName}`
    },
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  let brandName = "G7 MENU"
  let accentTheme = "violet"

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('account_id')
      .eq('user_id', user.id)
      .maybeSingle()
    if (profile?.account_id) {
      const branding = await loadAccountBranding(profile.account_id)
      if (branding) {
        brandName = branding.brandName
        accentTheme = branding.accentTheme
      }
    }
  }

  const colors = themeColors[accentTheme] || themeColors.violet

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        :root {
          --primary: ${colors.primary};
          --ring: ${colors.ring};
        }
      `}} />
      <OrderNotifications />
      <DashboardShell brandName={brandName}>
        {children}
      </DashboardShell>
    </>
  )
}
