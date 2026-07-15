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
  { id: '4b18c650-705a-4467-bc1a-5b1234567890', name: 'Starter', price: 49.00, currency: 'BRL', interval: 'month', features: ['contacts:1000', 'users:3', 'integrations:1'] },
  { id: '5c29d760-816b-5578-cd2b-6b2345678901', name: 'Pro', price: 149.00, currency: 'BRL', interval: 'month', features: ['contacts:10000', 'users:10', 'integrations:3', 'ai_agent:true'] },
  { id: '6d3ae870-927c-6689-de3c-7c3456789012', name: 'Enterprise', price: 299.00, currency: 'BRL', interval: 'month', features: ['contacts:999999', 'users:99', 'integrations:99', 'ai_agent:true', 'whitelabel:true'] },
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
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('mock')) {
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
