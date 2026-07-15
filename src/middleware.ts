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

  // 1. EXTRACT SUBDOMAIN
  const host = request.headers.get('host') || ''
  const hostname = host.split(':')[0]
  
  let subdomain = ''
  const rootDomains = ['dialogu.app', 'localhost', '127.0.0.1']
  
  if (!rootDomains.includes(hostname)) {
    const parts = hostname.split('.')
    if (parts.length > 2) {
      subdomain = parts[0]
    } else if (parts.length === 2 && hostname.endsWith('.localhost')) {
      subdomain = parts[0]
    }
  }

  // Define clean helper to build absolute URLs for redirects
  const getAbsoluteUrl = (sub: string, path: string) => {
    const url = request.nextUrl.clone()
    const proto = request.headers.get('x-forwarded-proto') || 'http'
    const port = host.split(':')[1] ? `:${host.split(':')[1]}` : ''
    
    let baseHost = hostname
    // Strip existing subdomain if any
    if (subdomain) {
      baseHost = hostname.replace(`${subdomain}.`, '')
    }
    
    const targetHost = sub ? `${sub}.${baseHost}` : baseHost
    url.href = `${proto}://${targetHost}${port}${path}`
    return url
  }

  // 2. ROUTING LOGIC BY SUBDOMAIN
  if (subdomain === 'admin') {
    // If accessing admin subdomain, rewrite route internally to /admin
    if (!request.nextUrl.pathname.startsWith('/admin')) {
      const url = request.nextUrl.clone()
      url.pathname = `/admin${request.nextUrl.pathname === '/' ? '' : request.nextUrl.pathname}`
      return withRefreshedCookies(NextResponse.rewrite(url))
    }
  } else if (subdomain && subdomain !== 'www') {
    // Fetch account slug details
    let accountId = ''
    let accountStatus = 'active'
    let accountExists = false

    if (isMockMode) {
      if (subdomain === 'gvitor') {
        accountId = 'a1'
        accountStatus = 'active'
        accountExists = true
      }
    } else {
      try {
        const { data } = await supabase
          .from('accounts')
          .select('id, status')
          .eq('slug', subdomain)
          .maybeSingle()
        if (data) {
          accountId = data.id
          accountStatus = data.status
          accountExists = true
        }
      } catch (err) {
        console.error('Error fetching subdomain account:', err)
      }
    }

    if (!accountExists) {
      // Redirect to landing page if subdomain doesn't exist
      return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl('', '/')))
    }

    // Handle Suspended Accounts
    if (accountStatus === 'suspended') {
      if (!request.nextUrl.pathname.startsWith('/billing-suspended') && !request.nextUrl.pathname.startsWith('/api')) {
        return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl(subdomain, '/billing-suspended')))
      }
    } else {
      // If not suspended, do not allow staying on suspended page
      if (request.nextUrl.pathname.startsWith('/billing-suspended')) {
        return withRefreshedCookies(NextResponse.redirect(getAbsoluteUrl(subdomain, '/dashboard')))
      }
    }

    // Verify user membership matches subdomain (Skip for Super Admins)
    if (user && accountExists) {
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

      if (!isSuperAdmin && userAccountId !== accountId) {
        // User logged in but belongs to another subdomain. Redirect them to their own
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
            // No account associated, redirect to logout / root
            const url = request.nextUrl.clone()
            url.pathname = '/login'
            return withRefreshedCookies(NextResponse.redirect(url))
          }
        }
      }
    }

    // Inject subdomain & account context into headers
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-account-slug', subdomain)
    requestHeaders.set('x-account-id', accountId)

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      }
    })
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })
    return response
  }

  // 3. SECURE PAGES & AUTHORIZATION
  // Check if pathname starts with admin
  if (request.nextUrl.pathname.startsWith('/admin')) {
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
      // Fallback if no slug exists yet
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
