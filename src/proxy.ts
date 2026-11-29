import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

// الـ pages اللي كل role يقدر يدخلها
const ROLE_ALLOWED_PATHS: Record<string, string[]> = {
  owner:   ['*'], // كل حاجة
  manager: ['/dashboard', '/dashboard/menu', '/dashboard/orders', '/dashboard/tables',
            '/dashboard/reports', '/dashboard/crm', '/dashboard/promotions', '/kds', '/pos'],
  cashier: ['/dashboard/orders', '/pos'],
  chef:    ['/kds'],
};

function getRoleFromCookie(request: NextRequest): string | null {
  return request.cookies.get('user_role')?.value ?? null;
}

function canRoleAccessPath(role: string, path: string): boolean {
  const allowed = ROLE_ALLOWED_PATHS[role] ?? [];
  if (allowed.includes('*')) return true;

  // استخرج الـ path بدون الـ locale prefix
  // مثال: /ar/dashboard/settings → /dashboard/settings
  const pathWithoutLocale = path.replace(/^\/(ar|en)/, '');

  return allowed.some(allowedPath =>
    pathWithoutLocale === allowedPath ||
    pathWithoutLocale.startsWith(allowedPath + '/')
  );
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ─── Root redirect ──────────────────────────────────────────────
  if (pathname === '/') {
    return NextResponse.redirect(new URL('/ar', request.url));
  }

  const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH || 'sa-admin';

  // ─── Super Admin Dashboard ──────────────────────────────────────
  if (pathname.includes(`/${saPath}/dashboard`)) {
    const saToken = request.cookies.get('sa_token')?.value;
    if (!saToken) {
      return NextResponse.redirect(new URL(`/ar/${saPath}`, request.url));
    }
    return intlMiddleware(request);
  }

  // ─── Super Admin Login ──────────────────────────────────────────
  if (pathname.includes(`/${saPath}`)) {
    return intlMiddleware(request);
  }

  // ─── Restaurant Protected Routes ────────────────────────────────
  const isProtected =
    pathname.includes('/dashboard') ||
    pathname.includes('/pos') ||
    pathname.includes('/kds');

  if (isProtected) {
    const token = request.cookies.get('restaurant_token')?.value;

    // مش logged in
    if (!token) {
      return NextResponse.redirect(new URL('/ar/login', request.url));
    }

    // تحقق من الـ role
    const role = getRoleFromCookie(request);

    if (role && role !== 'owner') {
      const hasAccess = canRoleAccessPath(role, pathname);

      if (!hasAccess) {
        // وجّهه للصفحة المسموح له بيها
        const redirectMap: Record<string, string> = {
          manager: '/ar/dashboard/orders',
          cashier: '/ar/pos',
          chef:    '/ar/kds',
        };
        const redirectTo = redirectMap[role] ?? '/ar/login';
        return NextResponse.redirect(new URL(redirectTo, request.url));
      }
    }
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};