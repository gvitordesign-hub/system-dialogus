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
