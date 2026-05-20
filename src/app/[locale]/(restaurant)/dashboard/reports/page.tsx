'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { TrendingUp, ShoppingBag, Users, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';

interface Summary {
  today_sales: number;
  today_orders: number;
  avg_order: number;
  total_customers: number;
}

interface DailySale {
  date: string;
  total: number;
  orders: number;
}

interface Bestseller {
  name: { ar: string; en: string } | string;
  total_qty: number;
  total_revenue: number;
}

interface ByType {
  type: string;
  count: number;
  total: number;
}

export default function ReportsPage() {
  const locale = useLocale();
  const [summary, setSummary]         = useState<Summary | null>(null);
  const [dailySales, setDailySales]   = useState<DailySale[]>([]);
  const [bestsellers, setBestsellers] = useState<Bestseller[]>([]);
  const [byType, setByType]           = useState<ByType[]>([]);
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [summaryRes, dailyRes, bestRes, typeRes] = await Promise.all([
        api.get('/restaurant/reports/summary'),
        api.get('/restaurant/reports/daily-sales'),
        api.get('/restaurant/reports/bestsellers'),
        api.get('/restaurant/reports/by-type'),
      ]);
      setSummary(summaryRes.data);
      setDailySales(dailyRes.data.sales ?? []);
      setBestsellers(bestRes.data.bestsellers ?? []);
      setByType(typeRes.data.by_type ?? []);
    } catch {
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const getItemName = (name: { ar: string; en: string } | string) => {
    if (typeof name === 'string') return name;
    return locale === 'ar' ? name.ar : name.en;
  };

  const TYPE_LABELS: Record<string, string> = {
    dine_in:  locale === 'ar' ? 'صالة'    : 'Dine In',
    takeaway: locale === 'ar' ? 'تيك أوي' : 'Takeaway',
    delivery: locale === 'ar' ? 'دليفري'  : 'Delivery',
  };

  const maxSale = Math.max(...dailySales.map(d => d.total), 1);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <h1 className="text-2xl font-bold text-slate-800">
        {locale === 'ar' ? 'التقارير والإحصائيات' : 'Reports & Analytics'}
      </h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: locale === 'ar' ? 'مبيعات اليوم' : "Today's Sales",
            value: `${summary?.today_sales?.toFixed(2) ?? 0} ${locale === 'ar' ? 'ج.م' : 'EGP'}`,
            icon: TrendingUp,
            color: 'text-green-500',
            bg: 'bg-green-50',
          },
          {
            label: locale === 'ar' ? 'طلبات اليوم' : "Today's Orders",
            value: summary?.today_orders ?? 0,
            icon: ShoppingBag,
            color: 'text-blue-500',
            bg: 'bg-blue-50',
          },
          {
            label: locale === 'ar' ? 'متوسط الطلب' : 'Avg Order',
            value: `${summary?.avg_order?.toFixed(2) ?? 0} ${locale === 'ar' ? 'ج.م' : 'EGP'}`,
            icon: DollarSign,
            color: 'text-orange-500',
            bg: 'bg-orange-50',
          },
          {
            label: locale === 'ar' ? 'إجمالي العملاء' : 'Total Customers',
            value: summary?.total_customers ?? 0,
            icon: Users,
            color: 'text-purple-500',
            bg: 'bg-purple-50',
          },
        ].map((card, i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className={`w-10 h-10 ${card.bg} rounded-xl flex items-center justify-center mb-3`}>
              <card.icon className={`w-5 h-5 ${card.color}`} />
            </div>
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-sm text-slate-500 mt-1">{card.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Daily Sales Chart */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <h2 className="font-bold text-slate-800 mb-4">
            {locale === 'ar' ? 'المبيعات اليومية (آخر 30 يوم)' : 'Daily Sales (Last 30 Days)'}
          </h2>
          {dailySales.length === 0 ? (
            <p className="text-slate-400 text-center py-8 text-sm">
              {locale === 'ar' ? 'لا توجد بيانات' : 'No data available'}
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {dailySales.map((day, i) => (
                <div key={i} className="flex items-center gap-3">
                  <p className="text-xs text-slate-400 w-20 flex-shrink-0">
                    {new Date(day.date).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', {
                      month: 'short', day: 'numeric'
                    })}
                  </p>
                  <div className="flex-1 bg-slate-100 rounded-full h-2">
                    <div
                      className="bg-orange-400 h-2 rounded-full transition-all"
                      style={{ width: `${(day.total / maxSale) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs font-medium text-slate-700 w-20 text-end">
                    {day.total.toFixed(0)} {locale === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* By Type */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <h2 className="font-bold text-slate-800 mb-4">
            {locale === 'ar' ? 'الطلبات حسب النوع' : 'Orders by Type'}
          </h2>
          {byType.length === 0 ? (
            <p className="text-slate-400 text-center py-8 text-sm">
              {locale === 'ar' ? 'لا توجد بيانات' : 'No data available'}
            </p>
          ) : (
            <div className="space-y-4">
              {byType.map((item, i) => {
                const total = byType.reduce((sum, t) => sum + t.count, 0);
                const pct   = total > 0 ? Math.round((item.count / total) * 100) : 0;
                const colors = ['bg-orange-400', 'bg-blue-400', 'bg-green-400'];
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-slate-700">
                        {TYPE_LABELS[item.type] ?? item.type}
                      </p>
                      <p className="text-sm text-slate-500">{item.count} ({pct}%)</p>
                    </div>
                    <div className="bg-slate-100 rounded-full h-2.5">
                      <div
                        className={`${colors[i % colors.length]} h-2.5 rounded-full`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {item.total?.toFixed(2)} {locale === 'ar' ? 'ج.م' : 'EGP'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* Bestsellers */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <h2 className="font-bold text-slate-800 mb-4">
          {locale === 'ar' ? 'الأكثر مبيعاً' : 'Bestsellers'}
        </h2>
        {bestsellers.length === 0 ? (
          <p className="text-slate-400 text-center py-8 text-sm">
            {locale === 'ar' ? 'لا توجد بيانات' : 'No data available'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-start py-3 px-4 text-sm font-medium text-slate-500">#</th>
                  <th className="text-start py-3 px-4 text-sm font-medium text-slate-500">
                    {locale === 'ar' ? 'الصنف' : 'Item'}
                  </th>
                  <th className="text-start py-3 px-4 text-sm font-medium text-slate-500">
                    {locale === 'ar' ? 'الكمية' : 'Qty'}
                  </th>
                  <th className="text-start py-3 px-4 text-sm font-medium text-slate-500">
                    {locale === 'ar' ? 'الإيراد' : 'Revenue'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {bestsellers.map((item, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-sm text-slate-400">{i + 1}</td>
                    <td className="py-3 px-4 text-sm font-medium text-slate-800">
                      {getItemName(item.name)}
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">{item.total_qty}</td>
                    <td className="py-3 px-4 text-sm font-medium text-orange-500">
                      {item.total_revenue?.toFixed(2)} {locale === 'ar' ? 'ج.م' : 'EGP'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}