import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { toast } from 'sonner';

// ============================================================
// SIMULADOR (MOCK) DO SUPABASE CLIENT
// ============================================================

const getMockData = (key: string, defaults: any) => {
  if (typeof window === 'undefined') return defaults;
  const stored = localStorage.getItem(`mock:${key}`);
  if (stored) return JSON.parse(stored);
  localStorage.setItem(`mock:${key}`, JSON.stringify(defaults));
  return defaults;
};

const setMockData = (key: string, data: any) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(`mock:${key}`, JSON.stringify(data));
};

// Dados Mock Iniciais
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

const INITIAL_AGENT_CONFIG = {
  id: 'ac1',
  account_id: 'a1',
  enabled: true,
  openrouter_key: '••••••••',
  model_id: 'google/gemini-flash-2.0',
  instructions: 'Você é o Vitor, assistente virtual inteligente da GVitor Sistemas. Responda de forma direta e prestativa.',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const INITIAL_KNOWLEDGE = [
  { id: 'k1', account_id: 'a1', title: 'Horário de Funcionamento', content: 'Nosso horário de funcionamento é de Segunda a Sexta, das 9h às 18h.', created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  { id: 'k2', account_id: 'a1', title: 'Suporte CRM', content: 'O suporte técnico do CRM pode ser acionado por WhatsApp ou através do e-mail suporte@gvitor.com.', created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
];

const INITIAL_CONVERSATIONS = [
  {
    id: 'c1',
    account_id: 'a1',
    user_id: 'u1',
    contact_id: 'co1',
    status: 'open',
    assigned_agent_id: 'u1',
    last_message_text: 'Qual o horário de funcionamento?',
    unread_count: 0,
    agent_paused: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    contact: { id: 'co1', name: 'João Silva', phone: '+55 11 99999-9999' }
  },
  {
    id: 'c2',
    account_id: 'a1',
    user_id: 'u1',
    contact_id: 'co2',
    status: 'open',
    assigned_agent_id: null,
    last_message_text: 'Obrigado pelo retorno!',
    unread_count: 0,
    agent_paused: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    contact: { id: 'co2', name: 'Maria Souza', phone: '+55 21 88888-8888' }
  }
];

const INITIAL_MESSAGES = [
  { id: 'm1', conversation_id: 'c1', sender_type: 'customer', content_type: 'text', content_text: 'Olá, tudo bem?', status: 'read', created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: 'm2', conversation_id: 'c1', sender_type: 'bot', content_type: 'text', content_text: 'Olá! Tudo ótimo. Como posso ajudar você hoje?', status: 'read', created_at: new Date(Date.now() - 3500000).toISOString() },
  { id: 'm3', conversation_id: 'c1', sender_type: 'customer', content_type: 'text', content_text: 'Qual o horário de funcionamento?', status: 'read', created_at: new Date(Date.now() - 60000).toISOString() }
];

let browserClient: SupabaseClient | undefined;
let mockClient: any;

export function createClient() {
  const isMockEnv = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock')
  if (isMockEnv && process.env.NODE_ENV === 'production') {
    throw new Error('Mock mode is not allowed in production. Set NEXT_PUBLIC_SUPABASE_URL to a real Supabase project URL.')
  }

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !isMockEnv) {
    if (browserClient) return browserClient;
    browserClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
    return browserClient;
  }

  if (mockClient) return mockClient;

  mockClient = {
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
      signInWithPassword: async ({ email, password }: any) => {
        toast.success(`Entrando como ${email}`);
        return {
          data: {
            user: { id: 'u1', email: email || 'vitor@gvitor.com' },
            session: { access_token: 'mock-access-token' }
          },
          error: null
        };
      },
      signUp: async ({ email, password }: any) => {
        toast.success(`Conta criada para ${email}`);
        return {
          data: {
            user: { id: 'u1', email: email || 'vitor@gvitor.com' },
            session: { access_token: 'mock-access-token' }
          },
          error: null
        };
      },
      signOut: async () => {
        toast.info('Simulação: SignOut acionado.');
        return { error: null };
      },
      onAuthStateChange: (callback: any) => {
        // Simula usuário logado imediatamente
        setTimeout(() => {
          callback('SIGNED_IN', {
            user: { id: 'u1', email: 'vitor@gvitor.com' }
          });
        }, 10);
        return { data: { subscription: { unsubscribe: () => {} } } };
      }
    },
    from: (table: string) => {
      let dataList: any[] = [];
      let mockKey = '';

      switch (table) {
        case 'profiles':
          dataList = [getMockData('profiles', INITIAL_PROFILE)];
          mockKey = 'profiles';
          break;
        case 'accounts':
          const accountsVal = getMockData('accounts', [INITIAL_ACCOUNT]);
          dataList = Array.isArray(accountsVal) ? accountsVal : [accountsVal];
          mockKey = 'accounts';
          break;
        case 'plans':
          dataList = getMockData('plans', INITIAL_PLANS);
          mockKey = 'plans';
          break;
        case 'account_branding':
          const brandingVal = getMockData('account_branding', [INITIAL_ACCOUNT_BRANDING]);
          dataList = Array.isArray(brandingVal) ? brandingVal : [brandingVal];
          mockKey = 'account_branding';
          break;
        case 'whatsapp_config':
          dataList = [getMockData('whatsapp_config', INITIAL_WHATSAPP_CONFIG)];
          mockKey = 'whatsapp_config';
          break;
        case 'agent_config':
          const singleConfig = getMockData('agent_config', INITIAL_AGENT_CONFIG);
          dataList = singleConfig ? [singleConfig] : [];
          mockKey = 'agent_config';
          break;
        case 'agent_knowledge':
          dataList = getMockData('agent_knowledge', INITIAL_KNOWLEDGE);
          mockKey = 'agent_knowledge';
          break;
        case 'conversations':
          dataList = getMockData('conversations', INITIAL_CONVERSATIONS);
          mockKey = 'conversations';
          break;
        case 'messages':
          dataList = getMockData('messages', INITIAL_MESSAGES);
          mockKey = 'messages';
          break;
        default:
          dataList = [];
      }

      const builder: any = {
        select: (fields?: string) => builder,
        eq: (col: string, val: any) => {
          if (col === 'conversation_id') {
            dataList = dataList.filter(item => item.conversation_id === val);
          } else if (col === 'id') {
            dataList = dataList.filter(item => item.id === val);
          } else if (col === 'account_id') {
            // Ignorado no mock
          }
          return builder;
        },
        gte: (col: string, val: any) => builder,
        gt: (col: string, val: any) => builder,
        lte: (col: string, val: any) => builder,
        lt: (col: string, val: any) => builder,
        in: (col: string, val: any[]) => builder,
        is: (col: string, val: any) => builder,
        neq: (col: string, val: any) => builder,
        range: (from: number, to: number) => builder,
        ilike: (col: string, val: any) => builder,
        like: (col: string, val: any) => builder,
        contains: (col: string, val: any) => builder,
        order: (col: string, options?: any) => {
          // Ordenação simples por criados em
          dataList.sort((a, b) => {
            const timeA = new Date(a.created_at || 0).getTime();
            const timeB = new Date(b.created_at || 0).getTime();
            return options?.ascending ? timeA - timeB : timeB - timeA;
          });
          return builder;
        },
        limit: (num: number) => {
          dataList = dataList.slice(0, num);
          return builder;
        },
        maybeSingle: async () => {
          return { data: dataList[0] || null, error: null };
        },
        single: async () => {
          return { data: dataList[0] || null, error: null };
        },
        insert: (payload: any) => {
          const toInsert = Array.isArray(payload) ? payload : [payload];
          const newItems = toInsert.map((item, idx) => ({
            id: `mock-${Date.now()}-${idx}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item
          }));

          if (mockKey) {
            const current = mockKey === 'agent_config' ? getMockData(mockKey, INITIAL_AGENT_CONFIG) : getMockData(mockKey, []);
            if (mockKey === 'agent_config') {
              setMockData(mockKey, newItems[0]);
            } else {
              setMockData(mockKey, [...newItems, ...current]);
            }
          }
          dataList = newItems;
          return builder;
        },
        update: (payload: any) => {
          if (mockKey) {
            const current = getMockData(mockKey, []);
            if (mockKey === 'agent_config') {
              const updated = { ...current, ...payload, updated_at: new Date().toISOString() };
              setMockData(mockKey, updated);
              dataList = [updated];
            } else if (mockKey === 'accounts') {
              const updatedList = (Array.isArray(current) ? current : [current]).map((a: any) => {
                if (dataList.some(d => d.id === a.id)) {
                  return { ...a, ...payload, updated_at: new Date().toISOString() };
                }
                return a;
              });
              setMockData(mockKey, updatedList);
              dataList = updatedList.filter((a: any) => dataList.some(d => d.id === a.id));
            } else if (mockKey === 'account_branding') {
              const updatedList = (Array.isArray(current) ? current : [current]).map((b: any) => {
                if (dataList.some(d => d.account_id === b.account_id)) {
                  return { ...b, ...payload, updated_at: new Date().toISOString() };
                }
                return b;
              });
              setMockData(mockKey, updatedList);
              dataList = updatedList.filter((b: any) => dataList.some(d => d.account_id === b.account_id));
            } else if (mockKey === 'conversations') {
              // Atualiza todos na dataList correspondente
              const updatedList = current.map((c: any) => {
                if (dataList.some(d => d.id === c.id)) {
                  return { ...c, ...payload, updated_at: new Date().toISOString() };
                }
                return c;
              });
              setMockData(mockKey, updatedList);
              dataList = updatedList.filter((c: any) => dataList.some(d => d.id === c.id));
            } else if (mockKey === 'agent_knowledge') {
              const updatedList = current.map((k: any) => {
                if (dataList.some(d => d.id === k.id)) {
                  return { ...k, ...payload, updated_at: new Date().toISOString() };
                }
                return k;
              });
              setMockData(mockKey, updatedList);
              dataList = updatedList.filter((k: any) => dataList.some(d => d.id === k.id));
            }
          }
          return builder;
        },
        delete: () => {
          if (mockKey) {
            const current = getMockData(mockKey, []);
            const remains = current.filter((item: any) => !dataList.some(d => d.id === item.id));
            setMockData(mockKey, remains);
            dataList = [];
          }
          return builder;
        },
        then: (resolve: any) => {
          resolve({ data: dataList, error: null });
        }
      };

      return builder;
    },
    channel: (name: string) => {
      const channelObj = {
        on: (event: string, config: any, callback: any) => {
          return channelObj;
        },
        subscribe: () => {
          return channelObj;
        }
      };
      return channelObj;
    },
    removeChannel: () => {},
    // Mock for supabase.rpc() — used by PresenceHeartbeat and other RPCs.
    // In mock mode, all RPCs succeed silently so no unhandledRejection is thrown.
    rpc: async (fn: string, _args?: Record<string, unknown>) => {
      return { data: null, error: null };
    },
  } as any;
  return mockClient;
}
