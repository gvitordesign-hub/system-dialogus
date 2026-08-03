import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// ============================================================
// SIMULADOR (MOCK) DO SUPABASE SERVER CLIENT
// ============================================================

const INITIAL_PROFILE = {
  id: 'p1',
  full_name: 'Vitor CRM',
  email: 'vitor@gvitor.com',
  avatar_url: null,
  role: 'admin',
  beta_features: [],
  account_id: 'a1',
  account_role: 'owner',
  is_super_admin: true,
};

const INITIAL_ACCOUNT = {
  id: 'a1',
  name: 'GVitor Sistemas',
  default_currency: 'BRL',
  slug: 'gvitor',
  plan_id: '4b18c650-705a-4467-bc1a-5b1234567890',
  status: 'active',
  trial_ends_at: null,
  stripe_customer_id: null,
  stripe_subscription_id: null,
};

const INITIAL_PLANS = [
  { id: '4b18c650-705a-4467-bc1a-5b1234567890', name: 'Starter', slug: 'starter', price_cents: 4900, currency: 'BRL', billing_interval: 'monthly', max_contacts: 500, max_team_members: 3, max_messages_month: 5000, features: ['inbox', 'contacts', 'pipelines'], is_active: true, position: 1 },
  { id: '5c29d760-816b-5578-cd2b-6b2345678901', name: 'Pro', slug: 'pro', price_cents: 14900, currency: 'BRL', billing_interval: 'monthly', max_contacts: 5000, max_team_members: 10, max_messages_month: 50000, features: ['inbox', 'contacts', 'pipelines', 'ai_agent', 'broadcasts', 'flows'], is_active: true, position: 2 },
  { id: '6d3ae870-927c-6689-de3c-7c3456789012', name: 'Enterprise', slug: 'enterprise', price_cents: 29900, currency: 'BRL', billing_interval: 'monthly', max_contacts: 999999, max_team_members: 99, max_messages_month: 9999999, features: ['inbox', 'contacts', 'pipelines', 'ai_agent', 'broadcasts', 'flows', 'whitelabel'], is_active: true, position: 3 },
];

const INITIAL_ACCOUNT_BRANDING = {
  account_id: 'a1',
  brand_name: 'GVitor Sistemas',
  accent_theme: 'violet',
  logo_url: null,
};

const INITIAL_WHATSAPP_CONFIG = {
  id: 'w1',
  account_id: 'a1',
  status: 'connected',
  phone_number_id: '12345',
  waba_id: '67890',
  access_token: '••••••••',
  verify_token: 'verify_token_123',
};

export async function createClient() {
  const isMockEnv = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock')
  if (isMockEnv && process.env.NODE_ENV === 'production') {
    throw new Error('Mock mode is not allowed in production. Set NEXT_PUBLIC_SUPABASE_URL to a real Supabase project URL.')
  }

  if (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !isMockEnv) {
    const cookieStore = await cookies()
    return createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {
              // The `setAll` method was called from a Server Component.
              // This can be ignored if you have middleware refreshing sessions.
            }
          },
        },
      }
    )
  }

  return {
    auth: {
      getSession: async () => ({
        data: {
          session: {
            user: { id: 'u1', email: 'vitor@gvitor.com' },
            access_token: 'mock-access-token',
          }
        },
        error: null
      }),
      getUser: async () => ({
        data: {
          user: { id: 'u1', email: 'vitor@gvitor.com' }
        },
        error: null
      }),
      signInWithPassword: async ({ email, password }: any) => ({
        data: {
          user: { id: 'u1', email: email || 'vitor@gvitor.com' },
          session: { access_token: 'mock-access-token' }
        },
        error: null
      }),
      signUp: async ({ email, password }: any) => ({
        data: {
          user: { id: 'u1', email: email || 'vitor@gvitor.com' },
          session: { access_token: 'mock-access-token' }
        },
        error: null
      }),
    },
    from: (table: string) => {
      let dataList: any[] = [];

      switch (table) {
        case 'profiles':
          dataList = [INITIAL_PROFILE];
          break;
        case 'accounts':
          dataList = [INITIAL_ACCOUNT];
          break;
        case 'plans':
          dataList = INITIAL_PLANS;
          break;
        case 'account_branding':
          dataList = [INITIAL_ACCOUNT_BRANDING];
          break;
        case 'whatsapp_config':
          dataList = [INITIAL_WHATSAPP_CONFIG];
          break;
        default:
          dataList = [];
      }

      const builder: any = {
        select: (fields?: string) => builder,
        eq: (col: string, val: any) => builder,
        maybeSingle: async () => ({ data: dataList[0] || null, error: null }),
        single: async () => ({ data: dataList[0] || null, error: null }),
        then: (resolve: any) => resolve({ data: dataList, error: null }),
      };

      return builder;
    }
  } as any;
}
