'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, UtensilsCrossed, ShoppingCart,
  Users, BarChart2, Settings, ChefHat,
  Tag, Building2, LogOut, AlertCircle, Package,
  Menu, X, Globe,
} from 'lucide-react';
import { api, clearRestaurantAuth } from '@/lib/api';
import { usePlanFeatures, clearPlanFeaturesCache } from '@/hooks/usePlanFeatures';
import { useAuthStore } from '@/store/authStore';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const locale   = useLocale();
  const router   = useRouter();
  const pathname = usePathname();
  const isRtl    = locale === 'ar';

  const { has, plan, canAccess, isOwner, loading } = usePlanFeatures();
  const { user, hydrate } = useAuthStore();

  const [restaurant, setRestaurant] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => { hydrate(); }, [hydrate]);
  useEffect(() => { loadRestaurant(); }, []);
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  const loadRestaurant = async () => {
    try {
      const res = await api.get('/restaurant/settings');
      setRestaurant(res.data.settings);
    } catch {
      router.push(`/${locale}/login`);
    }
  };

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    clearRestaurantAuth();
    clearPlanFeaturesCache();
    document.cookie = 'restaurant_token=; max-age=0; path=/';
    router.push(`/${locale}/login`);
  };

  const switchLocalePath = pathname.replace(`/${locale}/`, `/${locale === 'ar' ? 'en' : 'ar'}/`);

  const navItems = [
    { href: `/${locale}/dashboard`,            icon: LayoutDashboard, label: isRtl ? 'الرئيسية'  : 'Overview',   show: true,                               exact: true },
    { href: `/${locale}/dashboard/orders`,     icon: ShoppingCart,    label: isRtl ? 'الطلبات'   : 'Orders',     show: canAccess('orders') },
    { href: `/${locale}/dashboard/menu`,       icon: UtensilsCrossed, label: isRtl ? 'المنيو'    : 'Menu',       show: canAccess('menu') },
    { href: `/${locale}/dashboard/tables`,     icon: LayoutDashboard, label: isRtl ? 'الطاولات'  : 'Tables',     show: canAccess('tables') && has('qr_tables') },
    { href: `/${locale}/dashboard/crm`,        icon: Users,           label: isRtl ? 'العملاء'   : 'Customers',  show: canAccess('crm') && has('crm') },
    { href: `/${locale}/dashboard/promotions`, icon: Tag,             label: isRtl ? 'الكوبونات' : 'Promotions', show: canAccess('promotions') && has('promo_codes') },
    { href: `/${locale}/dashboard/reports`,    icon: BarChart2,       label: isRtl ? 'التقارير'  : 'Reports',    show: canAccess('reports') },
    { href: `/${locale}/dashboard/erp`,        icon: Package,         label: isRtl ? 'المخازن'   : 'Inventory',  show: canAccess('orders') && has('erp') },
    { href: `/${locale}/dashboard/staff`,      icon: Users,           label: isRtl ? 'الموظفين'  : 'Staff',      show: isOwner() },
    { href: `/${locale}/dashboard/settings`,   icon: Settings,        label: isRtl ? 'الإعدادات' : 'Settings',   show: isOwner() },
  ].filter(item => item.show);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + '/');

  const getRestaurantName = () => {
    if (!restaurant?.name) return '';
    if (typeof restaurant.name === 'object') return isRtl ? restaurant.name.ar : restaurant.name.en;
    return restaurant.name;
  };

  const statusColors: Record<string, string> = {
    active:    'bg-green-100 text-green-700',
    trial:     'bg-amber-100 text-amber-700',
    expired:   'bg-red-100 text-red-700',
    cancelled: 'bg-slate-100 text-slate-500',
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">

      {/* ── Logo ── */}
      <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center flex-shrink-0">
          <ChefHat className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold text-[13.5px] text-slate-800 leading-tight">Deebix Food</h1>
          {restaurant && (
            <p className="text-[11.5px] text-slate-400 mt-0.5 truncate">{getRestaurantName()}</p>
          )}
        </div>
        <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1.5 hover:bg-slate-100 rounded-lg text-slate-400">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ── Alerts ── */}
      {plan?.is_on_trial && (
        <div className="mx-4 mt-4 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
          <p className="text-[11.5px] text-amber-700 font-medium">
            {isRtl ? `تجربة مجانية — ${plan.days_remaining} يوم` : `Trial — ${plan.days_remaining} days`}
          </p>
        </div>
      )}
      {plan?.subscription_status === 'expired' && (
        <div className="mx-4 mt-4 px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
          <p className="text-[11.5px] text-red-700 font-medium">
            {isRtl ? 'انتهى الاشتراك — تواصل معنا' : 'Subscription expired'}
          </p>
        </div>
      )}

      {/* ── Nav ── */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-0.5">
        {loading ? (
          [...Array(6)].map((_, i) => (
            <div key={i} className="h-10 bg-slate-100 rounded-xl animate-pulse mb-2" />
          ))
        ) : (
          navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                isActive(item.href, item.exact)
                  ? 'bg-orange-50 text-orange-600'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <item.icon className={`w-4 h-4 flex-shrink-0 ${isActive(item.href, item.exact) ? 'text-orange-500' : ''}`} />
              <span className="flex-1">{item.label}</span>
              {isActive(item.href, item.exact) && (
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 flex-shrink-0" />
              )}
            </Link>
          ))
        )}
      </nav>

      {/* ── Footer ── */}
      <div className="px-3 pt-3 pb-4 border-t border-slate-100 flex flex-col gap-1.5">
        {plan && (
          <div className="flex items-center justify-between px-3 py-2.5 bg-slate-50 rounded-xl">
            <span className="text-[11.5px] text-slate-400">{isRtl ? 'الباقة' : 'Plan'}</span>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full capitalize ${statusColors[plan.subscription_status] ?? ''}`}>
              {plan.slug}
            </span>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-red-400 hover:bg-red-50 hover:text-red-500 transition-all"
        >
          <LogOut className="w-4 h-4" />
          {isRtl ? 'تسجيل الخروج' : 'Logout'}
        </button>
      </div>

    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50" dir={isRtl ? 'rtl' : 'ltr'}>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[232px] bg-white border-e border-slate-200 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <aside className={`fixed top-0 z-50 h-full w-64 bg-white shadow-xl flex flex-col transition-transform duration-300 lg:hidden
        ${isRtl ? 'right-0' : 'left-0'}
        ${sidebarOpen ? 'translate-x-0' : isRtl ? 'translate-x-full' : '-translate-x-full'}
      `}>
        <SidebarContent />
      </aside>

      <div className="flex-1 flex flex-col min-w-0">

        {/* Mobile Header */}
        <header className="lg:hidden bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <button onClick={() => setSidebarOpen(true)} className="p-2 hover:bg-slate-100 rounded-xl text-slate-500">
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-semibold text-[13.5px] text-slate-800">Deebix Food</h1>
          <Link href={switchLocalePath} className="p-2 hover:bg-slate-100 rounded-xl text-slate-500">
            <Globe className="w-5 h-5" />
          </Link>
        </header>

        {/* Desktop Topbar */}
        <header className="hidden lg:flex h-14 bg-white border-b border-slate-200 items-center justify-between px-6 flex-shrink-0">

          {/* Language Switch */}
          <Link
            href={switchLocalePath}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all"
          >
            <Globe className="w-4 h-4" />
            {locale === 'ar' ? 'English' : 'العربية'}
          </Link>

          {/* User Info */}
          <div className="flex items-center gap-3">
            <div className={isRtl ? 'text-right' : 'text-left'}>
              <p className="text-[13px] font-medium text-slate-800 leading-tight">{user?.name}</p>
              <p className="text-[11.5px] text-slate-400">{user?.email}</p>
            </div>
            <div className="w-8 h-8 bg-orange-100 border border-orange-200 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-orange-600 font-bold text-[12px]">
                {user?.name?.charAt(0) ?? 'U'}
              </span>
            </div>
          </div>

        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>

      </div>
    </div>
  );
}