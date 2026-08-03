import { createServerClient } from '@supabase/ssr'
import crypto from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'

// ============================================================
// CSP NONCE
// ============================================================
const buildCsp = (nonce: string) => {
  const isDev = process.env.NODE_ENV === 'development'
  return [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co",
    "media-src 'self' blob: https://*.supabase.co",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://openrouter.ai/api",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

const applyCspHeaders = <T extends NextResponse>(response: T, nonce: string): T => {
  response.headers.set('Content-Security-Policy', buildCsp(nonce))
  response.headers.set('x-nonce', nonce)
  return response
}

const respond = (body: unknown, init: ResponseInit & { headers?: Record<string, string> }, nonce: string): NextResponse =>
  applyCspHeaders(NextResponse.json(body, init), nonce)

const respondEmpty = (status: number, headers: Record<string, string>, nonce: string): NextResponse =>
  applyCspHeaders(new NextResponse(null, { status, headers }), nonce)

// ============================================================
// CSRF PROTECTION
// Validate Origin/Referer for state-changing API requests.
// ============================================================
const isCsrfSafe = (request: NextRequest): boolean => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return true
  if (!request.nextUrl.pathname.startsWith('/api/')) return true
  // Webhooks are called by external services — no CSRF check
  if (request.nextUrl.pathname.includes('/webhook')) return true
  // Health check
  if (request.nextUrl.pathname === '/api/health') return true

  const origin = request.headers.get('origin')
  const referer = request.headers.get('referer')
  const host = request.headers.get('host') || ''

  // If both origin and referer are missing, allow (browser always sends one)
  if (!origin && !referer) return true

  const allowedHosts = [
    host,
    process.env.NEXT_PUBLIC_APP_URL ? new URL(process.env.NEXT_PUBLIC_APP_URL).host : '',
    'localhost',
    '127.0.0.1',
  ].filter(Boolean)

  const check = (url: string): boolean =>
    allowedHosts.some(h => url.startsWith(`http://${h}`) || url.startsWith(`https://${h}`))

  if (origin && !check(origin)) return false
  if (referer && !check(referer)) return false

  return true
}

export async function middleware(request: NextRequest) {
  const nonce = crypto.randomUUID()

  const isSuperficialMock = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock') ?? false;
  if (isSuperficialMock && process.env.NODE_ENV === 'production') {
    console.error('[middleware] Mock mode is not allowed in production');
    return respond({ error: 'Server configuration error' }, { status: 500 }, nonce)
  }

  const isEffectiveMock = isSuperficialMock || (
    (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
    process.env.NODE_ENV !== 'production'
  );

  // ============================================================
  // CSRF PROTECTION (S1.1)
  // Block state-changing API requests from unrecognised origins.
  // ============================================================
  if (!isCsrfSafe(request)) {
    return respond({ error: 'CSRF: origin not allowed' }, { status: 403 }, nonce)
  }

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
      return respond({ error: `Request body too large. Maximum: ${maxBodySize} bytes` }, { status: 413 }, nonce)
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
        return respond({ error: 'CORS: origin not allowed' }, { status: 403, headers: { 'Access-Control-Allow-Origin': '' } }, nonce)
      }

      // Preflight OPTIONS — approved origin, echo back CORS headers.
      if (request.method === 'OPTIONS') {
return respondEmpty(204, {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '86400',
          }, nonce);
      }
    }
  }

  // Initialize Supabase Client
  let supabaseResponse = applyCspHeaders(NextResponse.next({ request }), nonce)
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
          supabaseResponse = applyCspHeaders(NextResponse.next({ request }), nonce)
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user = null
  if (isEffectiveMock) {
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
    return applyCspHeaders(response, nonce)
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

    if (isEffectiveMock) {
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

      if (isEffectiveMock) {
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
        if (isEffectiveMock) {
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
    if (isEffectiveMock) {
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
    if (!isEffectiveMock && user) {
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
    if (isEffectiveMock) {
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
  if (!user && request.nextUrl.pathname.startsWith('/api/whatsapp/') &&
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
