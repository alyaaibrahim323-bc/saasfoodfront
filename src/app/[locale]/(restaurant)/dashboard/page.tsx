'use client';

import { useEffect, useState } from 'react';
import { useTranslations ,useLocale} from 'next-intl';
import { api } from '@/lib/api';
import {
  TrendingUp, ShoppingBag, Users, Clock,
  ArrowUpRight, ArrowDownRight
} from 'lucide-react';
interface Stats {
  today_sales: number;
  today_orders: number;
  avg_order: number;
  total_customers: number;
}

export default function DashboardPage() {
  const t = useTranslations('dashboard');
    const locale = useLocale(); // ← ضيف السطر ده

  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/restaurant/reports/summary')
      .then(res => setStats(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      label: t('todaySales'),
      value: stats ? `${parseFloat(stats.today_sales as any ?? 0).toFixed(2)} ج.م` : '---',
      icon: TrendingUp,
      color: 'bg-green-50 text-green-600',
      iconBg: 'bg-green-100',
    },
    {
      label: t('totalOrders'),
      value: stats?.today_orders ?? '---',
      icon: ShoppingBag,
      color: 'bg-blue-50 text-blue-600',
      iconBg: 'bg-blue-100',
    },
    {
      label: t('avgOrder'),
value: stats ? `${parseFloat(stats.avg_order as any ?? 0).toFixed(2)} ج.م` : '---',
      icon: Clock,
      color: 'bg-orange-50 text-orange-600',
      iconBg: 'bg-orange-100',
    },
    {
      label: t('crm'),
      value: stats?.total_customers ?? '---',
      icon: Users,
      color: 'bg-purple-50 text-purple-600',
      iconBg: 'bg-purple-100',
    },
  ];

  return (
    <div className="space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">👋 {t('overview')}</h1>
        <p className="text-slate-500 text-sm mt-1">
          {new Date().toLocaleDateString('ar-EG', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
          })}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, i) => (
          <div key={i} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.iconBg}`}>
                <card.icon className={`w-5 h-5 ${card.color.split(' ')[1]}`} />
              </div>
              <ArrowUpRight className="w-4 h-4 text-green-500" />
            </div>
            <p className="text-2xl font-bold text-slate-800">
              {loading ? (
                <span className="animate-pulse bg-slate-200 rounded h-8 w-24 block" />
              ) : card.value}
            </p>
            <p className="text-sm text-slate-500 mt-1">{card.label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-4">{locale === 'ar' ? 'إجراءات سريعة' : 'Quick Actions'}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
           { 
  label: locale === 'ar' ? 'المطبخ' : 'Kitchen',
  href: `/${locale}/kds`,
  color: 'bg-slate-700'
},
{ 
  label: locale === 'ar' ? 'طلب جديد' : 'New Order',
  href: `/${locale}/pos`,
  color: 'bg-orange-500'
},
{ 
  label: locale === 'ar' ? 'المنيو' : 'Menu',
  href: `/${locale}/dashboard/menu`,
  color: 'bg-blue-500'
},
{ 
  label: locale === 'ar' ? 'الطلبات' : 'Orders',
  href: `/${locale}/dashboard/orders`,
  color: 'bg-green-500'
},
{ 
  label: locale === 'ar' ? 'العملاء' : 'Customers',
  href: `/${locale}/dashboard/crm`,
  color: 'bg-purple-500'
},
            
          ].map((action, i) => (
            
              <a key={i}
              href={action.href}
              className={`${action.color} text-white rounded-xl p-4 text-center text-sm font-medium hover:opacity-90 transition-opacity`}
            >
              {action.label}
            </a>
          ))}
        </div>
      </div>

    </div>
  );
}