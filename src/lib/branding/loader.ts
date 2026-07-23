import { createClient } from '@/lib/supabase/server'
import { DEFAULT_THEME } from '@/lib/themes'

export interface AccountBranding {
  brandName: string
  accentTheme: string
  logoUrl: string | null
}

export async function loadAccountBranding(accountId?: string | null): Promise<AccountBranding | null> {
  if (!accountId) return null
  
  const supabase = await createClient()
  const { data } = await supabase
    .from('account_branding')
    .select('*')
    .eq('account_id', accountId)
    .maybeSingle()
  
  if (!data) {
    // Criar registro padrão se não existir
    const { data: account } = await supabase
      .from('accounts')
      .select('name')
      .eq('id', accountId)
      .maybeSingle()
      
    return {
      brandName: account?.name || 'G7 MENU',
      accentTheme: DEFAULT_THEME,
      logoUrl: null,
    }
  }
  
  return {
    brandName: data.brand_name || 'G7 MENU',
    accentTheme: data.accent_theme || DEFAULT_THEME,
    logoUrl: data.logo_url || null,
  }
}
