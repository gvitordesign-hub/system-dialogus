import { NextResponse, type NextRequest } from 'next/server';

// ============================================================
// MIDDLWARE DE SIMULAÇÃO - SEM PROTEÇÃO DE AUTH
// ============================================================
export async function middleware(request: NextRequest) {
  // Permite acesso irrestrito a todas as páginas no modo simulado
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
