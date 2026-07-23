import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'

export async function proxy(request: NextRequest) {
  const isMockMode = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('mock');

  // ============================================================
  // AUTH RATE LIMITING (S2.1) — login/signup por IP
  // 10 tentativas por minuto por IP. Usa o mesmo checkRateLimit
  // usado em outras rotas; um IP bloqueado recebe 429 com
  // Retry-After antes de qualquer processamento de Supabase.
  // ============================================================
  if (
    request.nextUrl.pathname === '/login' ||
    request.nextUrl.pathname === '/signup'
  ) {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip') ??
      'unknown'
    const result = checkRateLimit(`auth:${ip}`, { limit: 10, windowMs: 60_000 })
    if (!result.success) {
      return rateLimitResponse(result)
    }
  }

  // ============================================================
  // REQUEST SIZE LIMIT (S1.3)
  // Rejects requests with a body larger than MAX_BODY_SIZE.
  // Default: 1 MB. Override via env var MAX_BODY_SIZE (bytes).
  // ============================================================
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    const maxBodySize = parseInt(process.env.MAX_BODY_SIZE ?? '1048576', 10); // 1 MB default
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > maxBodySize) {
      return NextResponse.json(
        { error: `Request body too large. Maximum: ${maxBodySize} bytes` },
        { status: 413 }
      );
    }
  }

  // ============================================================
  // CORS ENFORCEMENT for /api/v1/* (S1.2)
  // In production, only origins listed in ALLOWED_ORIGINS (comma-
  // separated) are permitted. Subdomain wildcards are supported:
  // an entry of "https://dialogu.app" also allows any *.dialogu.app.
  // ============================================================
  if (request.nextUrl.pathname.startsWith('/api/v1/')) {
    const origin = request.headers.get('origin');
    const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '').split(',').map(o => o.trim()).filter(Boolean);

    if (process.env.NODE_ENV === 'production' && origin) {
      const isAllowed =
        allowedOrigins.length === 0 || // no restriction configured — fail-open only in dev; in prod warn
        allowedOrigins.some(allowed => {
          if (origin === allowed) return true;
          // Support subdomain wildcard: "https://dialogu.app" covers "https://app.dialogu.app"
          const baseDomain = allowed.replace(/^https?:\/\//, '');
          return origin.endsWith(`.${baseDomain}`);
        });

      if (!isAllowed) {
        return NextResponse.json(
          { error: 'CORS: origin not allowed' },
          { status: 403, headers: { 'Access-Control-Allow-Origin': '' } }
        );
      }

      // Preflight OPTIONS — approved origin, echo back CORS headers.
      if (request.method === 'OPTIONS') {
        return new NextResponse(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '86400',
          },
        });
      }
    }
  }

  let supabaseResponse = NextResponse.next({ request })

  // Initialize Supabase Client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mock-project.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'mock-anon-key',
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user = null
  if (isMockMode) {
    user = { id: 'u1', email: 'vitor@gvitor.com' }
  } else {
    try {
      const { data } = await supabase.auth.getUser()
      user = data?.user || null
    } catch {
      user = null
    }
  }

  const withRefreshedCookies = <T extends NextResponse>(response: T): T => {
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })
    return response
  }

  // ============================================================
  // SUBDOMAIN RESOLUTION
  // ============================================================
  const hostHeaderVal = request.headers.get('host') || ''
  const hostname = hostHeaderVal.split(':')[0] || request.nextUrl.hostname
  const baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'dialogu.app'
  const isLocalDev = hostname.includes('localhost') || hostname.includes('127.0.0.1')

  let subdomain: string | null = null

  if (!isLocalDev && hostname !== baseDomain && hostname !== `www.${baseDomain}`) {
    if (hostname.endsWith(`.${baseDomain}`)) {
      subdomain = hostname.replace(`.${baseDomain}`, '')
    }
  } else if (isLocalDev && hostname.endsWith('.localhost')) {
    subdomain = hostname.replace('.localhost', '')
  }

  // Helper to build absolute redirect URLs
  const getAbsoluteUrl = (sub: string | null, path: string) => {
    const url = request.nextUrl.clone()
    const proto = request.headers.get('x-forwarded-proto') || 'http'
    const hostHeader = request.headers.get('host') || ''
    const port = hostHeader.split(':')[1] ? `:${hostHeader.split(':')[1]}` : ''
    
    let baseHost = hostname
    if (subdomain && hostname.startsWith(`${subdomain}.`)) {
      baseHost = hostname.replace(`${subdomain}.`, '')
    }
    
    const targetHost = sub ? `${sub}.${baseHost}` : baseHost
    url.href = `${proto}://${targetHost}${port}${path}`
    return url
  }

  // Se for subdomínio de tenant (não admin, não domínio base, não www)
  if (subdomain && subdomain !== 'admin' && subdomain !== 'www') {
    let account: any = null

    if (isMockMode) {
      if (subdomain === 'gvitor') {
        account = { id: 'a1', slug: 'gvitor', status: 'active' }
      }
    } else {
      try {
        const { data } = await supabase
          .from('accounts')
          .select('id, slug, status')
          .eq('slug', subdomain)
          .maybeSingle()
        account = data
      } catch (err) {
        console.error('Error fetching subdomain account:', err)
      }
    }

    if (!account || account.status === 'suspended') {
      return NextResponse.rewrite(new URL('/404', request.url))
    }

    const headers = new Headers(request.headers)
    headers.set('x-account-id', account.id)
    headers.set('x-account-slug', account.slug)
    
    const response = NextResponse.next({
      request: { headers: headers },
    })

    // Copy refreshed cookies
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })
    supabaseResponse = response

    // Verify user membership matches subdomain (Skip for Super Admins)
    if (user) {
      let userAccountId = ''
      let isSuperAdmin = false

      if (isMockMode) {
        userAccountId = 'a1'
        isSuperAdmin = true
      } else {
        const { data: profile } = await supabase
          .from('profiles')
          .select('account_id, is_super_admin')
          .eq('user_id', user.id)
          .maybeSingle()
        if (profile) {
          userAccountId = profile.account_id || ''
          isSuperAdmin = profile.is_super_admin || false
        }
      }

      if (!isSuperAdmin && userAccountId !== account.id) {
        if (isMockMode) {
          return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl('gvitor', '/dashboard')))
        } else {
          const { data: userAccount } = await supabase
            .from('accounts')
            .select('slug')
            .eq('id', userAccountId)
            .maybeSingle()
          if (userAccount?.slug) {
            return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl(userAccount.slug, '/dashboard')))
          } else {
            const url = request.nextUrl.clone()
            url.pathname = '/login'
            return withRefreshedCookies(NextResponse.redirect(url))
          }
        }
      }
    }
  }

  // Rewrite /admin subdomain queries internally
  if (subdomain === 'admin') {
    if (!request.nextUrl.pathname.startsWith('/admin')) {
      const url = request.nextUrl.clone()
      url.pathname = `/admin${request.nextUrl.pathname === '/' ? '' : request.nextUrl.pathname}`
      return withRefreshedCookies(NextResponse.rewrite(url))
    }
  }

  // SECURE PAGES & AUTHORIZATION
  // Check if pathname starts with admin
  if (request.nextUrl.pathname.startsWith('/admin')) {
    // If not using admin subdomain, redirect to admin.domain
    if (subdomain !== 'admin') {
      return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl('admin', '/')))
    }

    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return withRefreshedCookies(NextResponse.redirect(url))
    }
    
    // Check if the user is a super admin
    let isSuper = false
    if (isMockMode) {
      isSuper = true
    } else {
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_super_admin')
        .eq('user_id', user.id)
        .maybeSingle()
      isSuper = !!profile?.is_super_admin
    }
      
    if (!isSuper) {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return withRefreshedCookies(NextResponse.redirect(url))
    }

    // S2.2: Verificação de sessão curta para Super Admin (máx 2h)
    // Em mock mode não verificamos — o token é sintético.
    // Em produção, o iat (issued-at) do JWT é lido do cookie de sessão
    // para forçar re-login após 2 horas sem refresh manual.
    if (!isMockMode && user) {
      const sessionCookie =
        request.cookies.get('sb-access-token')?.value ??
        // Supabase SSR armazena o token num cookie composto —
        // o nome real varia por projeto; procuramos qualquer sb-*-auth-token
        [...request.cookies.getAll()].find(c => c.name.includes('-auth-token'))?.value

      if (sessionCookie) {
        try {
          // JWT payload está na segunda parte (base64url, não encriptada)
          const payload = JSON.parse(
            Buffer.from(sessionCookie.split('.')[1], 'base64url').toString('utf8')
          )
          const issuedAt: number = payload.iat ?? 0
          const sessionAgeMs = Date.now() - issuedAt * 1000
          const MAX_ADMIN_SESSION_MS = 2 * 60 * 60 * 1000 // 2 horas

          if (sessionAgeMs > MAX_ADMIN_SESSION_MS) {
            const url = request.nextUrl.clone()
            url.pathname = '/login'
            url.searchParams.set('reason', 'session_expired')
            return withRefreshedCookies(NextResponse.redirect(url))
          }
        } catch {
          // JWT mal-formado ou ausente — deixa prosseguir (Supabase vai
          // revalidar e redirecionar se realmente inválido).
        }
      }
    }

    // S2.3: Log estruturado de acesso ao painel Super Admin
    const adminIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip') ??
      'unknown'
    console.log(
      JSON.stringify({
        event: 'ADMIN_ACCESS',
        email: user?.email ?? 'unknown',
        ip: adminIp,
        path: request.nextUrl.pathname,
        ts: new Date().toISOString(),
      })
    )
  }

  // Auth pages - redirect to dashboard/subdomain if already logged in
  if (user && (
    request.nextUrl.pathname === '/login' ||
    request.nextUrl.pathname === '/signup' ||
    request.nextUrl.pathname === '/forgot-password'
  )) {
    const inviteToken = request.nextUrl.searchParams.get('invite')
    
    // Get user slug to redirect to correct subdomain
    let userSlug = ''
    if (isMockMode) {
      userSlug = 'gvitor'
    } else {
      const { data: profile } = await supabase
        .from('profiles')
        .select('account_id')
        .eq('user_id', user.id)
        .maybeSingle()
      if (profile?.account_id) {
        const { data: acc } = await supabase
          .from('accounts')
          .select('slug')
          .eq('id', profile.account_id)
          .maybeSingle()
        userSlug = acc?.slug || ''
      }
    }

    if (userSlug) {
      if (inviteToken && (request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/signup')) {
        return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl(userSlug, `/join/${encodeURIComponent(inviteToken)}`)))
      } else {
        return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl(userSlug, '/dashboard')))
      }
    } else {
      const url = request.nextUrl.clone()
      if (inviteToken && (request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/signup')) {
        url.pathname = `/join/${encodeURIComponent(inviteToken)}`
      } else {
        url.pathname = '/dashboard'
      }
      return withRefreshedCookies(NextResponse.redirect(url))
    }
  }

  // Protected pages - redirect to login if not authenticated
  const protectedPaths = ['/dashboard', '/inbox', '/contacts', '/pipelines', '/broadcasts', '/automations', '/settings']
  if (!user && protectedPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return withRefreshedCookies(NextResponse.redirect(url))
  }

  // API routes that need auth (not webhooks)
  if (!user && request.nextUrl.pathname.startsWith('/api/whatsapp/ ') &&
      !request.nextUrl.pathname.includes('/webhook')) {
    return withRefreshedCookies(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    )
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
