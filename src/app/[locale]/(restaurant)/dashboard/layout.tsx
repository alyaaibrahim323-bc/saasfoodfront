'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useAuthStore } from '@/store/authStore';
import {
  LayoutDashboard, UtensilsCrossed, ShoppingBag,
  Users, BarChart3, Tag, UserCog, Settings,
  LogOut, ChefHat, Menu, X, Globe
} from 'lucide-react';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const t        = useTranslations('dashboard');
  const locale   = useLocale();
  const router   = useRouter();
  const pathname = usePathname();
  const { user, tenant, logout, hydrate, isAuthenticated } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const token = localStorage.getItem('restaurant_token');
    if (!token) {
      router.push(`/${locale}/login`);
    }
  }, [locale, router]);

  const navItems = [
    { href: `/${locale}/dashboard`,             icon: LayoutDashboard, label: t('overview') },
    { href: `/${locale}/dashboard/menu`,        icon: UtensilsCrossed, label: t('menu') },
    { href: `/${locale}/dashboard/orders`,      icon: ShoppingBag,     label: t('orders') },
    { href: `/${locale}/dashboard/tables`,      icon: UtensilsCrossed, label: t('tables') },
    { href: `/${locale}/dashboard/crm`,         icon: Users,           label: t('crm') },
    { href: `/${locale}/dashboard/reports`,     icon: BarChart3,       label: t('reports') },
    { href: `/${locale}/dashboard/promotions`,  icon: Tag,             label: t('promotions') },
    { href: `/${locale}/dashboard/staff`,       icon: UserCog,         label: t('staff') },
    { href: `/${locale}/dashboard/settings`,    icon: Settings,        label: t('settings') },
  ];

  const handleLogout = () => {
    logout();
    document.cookie = 'restaurant_token=; max-age=0; path=/';
    router.push(`/${locale}/login`);
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">

      {/* Sidebar Overlay (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed top-0 bottom-0 z-30 w-64 bg-white border-e border-slate-200
        flex flex-col transition-transform duration-300
        lg:relative lg:translate-x-0
        ${locale === 'ar'
          ? sidebarOpen ? 'right-0 translate-x-0' : 'right-0 translate-x-full lg:translate-x-0'
          : sidebarOpen ? 'left-0 translate-x-0'  : 'left-0 -translate-x-full lg:translate-x-0'
        }
      `}>

        {/* Logo */}
        <div className="flex items-center gap-3 p-6 border-b border-slate-100">
          <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <ChefHat className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-800 text-sm truncate">
              {tenant?.name ?? 'Deebix Food'}
            </p>
            <p className="text-xs text-slate-400 truncate">{user?.role}</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              
                <a key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-orange-50 text-orange-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <item.icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-orange-500' : ''}`} />
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 space-y-1">
          
           <a href={locale === 'ar' ? pathname.replace('/ar/', '/en/') : pathname.replace('/en/', '/ar/')}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 transition-all"
          >
            <Globe className="w-4 h-4" />
            {locale === 'ar' ? 'English' : 'العربية'}
          </a>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-500 hover:bg-red-50 transition-all"
          >
            <LogOut className="w-4 h-4" />
            {t('overview') === 'نظرة عامة' ? 'تسجيل الخروج' : 'Logout'}
          </button>
        </div>

      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0">
          <button
            className="lg:hidden text-slate-500 hover:text-slate-700"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-3 ms-auto">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-800">{user?.name}</p>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
            <div className="w-9 h-9 bg-orange-100 rounded-full flex items-center justify-center">
              <span className="text-orange-600 font-bold text-sm">
                {user?.name?.charAt(0) ?? 'U'}
              </span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>

      </div>
    </div>
  );
}