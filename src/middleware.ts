import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const isMockMode = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('mock');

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

  const { data: { user } } = await supabase.auth.getUser()

  const withRefreshedCookies = <T extends NextResponse>(response: T): T => {
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })
    return response
  }

  // ============================================================
  // SUBDOMAIN RESOLUTION
  // ============================================================
  const hostname = request.nextUrl.hostname
  const baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'dialogu.app'
  const isLocalDev = hostname.includes('localhost') || hostname.includes('127.0.0.1')

  let subdomain: string | null = null

  if (!isLocalDev && hostname !== baseDomain && hostname !== `www.${baseDomain}`) {
    subdomain = hostname.replace(`.${baseDomain}`, '')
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
      url.pathname = '/dashboard'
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
