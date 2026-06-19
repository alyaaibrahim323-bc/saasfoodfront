import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
    if (pathname === '/') {
    return NextResponse.redirect(new URL('/ar', request.url));
  }
  const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH || 'sa-admin';

  // Protect super admin dashboard
  if (pathname.includes(`/${saPath}/dashboard`)) {
    const saToken = request.cookies.get('sa_token')?.value;
    if (!saToken) {
      return NextResponse.redirect(new URL(`/ar/${saPath}`, request.url));
    }
    return intlMiddleware(request);
  }

  // Skip protection for super admin login page
  if (pathname.includes(`/${saPath}`)) {
    return intlMiddleware(request);
  }

  // Protect restaurant dashboard, pos, kds
  if (
    pathname.includes('/dashboard') ||
    pathname.includes('/pos') ||
    pathname.includes('/kds')
  ) {
    const token = request.cookies.get('restaurant_token')?.value;
    if (!token) {
      return NextResponse.redirect(new URL('/ar/login', request.url));
    }
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};