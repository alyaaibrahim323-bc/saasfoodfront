'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Clock, ChefHat, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface Order {
  id: number;
  order_number: string;
  type: string;
  status: string;
  created_at: string;
  table_id: number | null;
  customer_name: string | null;
  notes: string | null;
  items: {
    id: number;
    name: { ar: string; en: string } | string;
    quantity: number;
    notes: string | null;
    addons: any[] | string | null;
  }[];
}

export default function KDSPage() {
  const locale = useLocale();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'dine_in' | 'takeaway' | 'delivery'>('all');

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 15000);
    return () => clearInterval(interval);
  }, [filter]);

  const loadOrders = async () => {
    try {
      const [pendingRes, confirmedRes, preparingRes] = await Promise.all([
        api.get('/restaurant/orders', { params: { status: 'pending' } }),
        api.get('/restaurant/orders', { params: { status: 'confirmed' } }),
        api.get('/restaurant/orders', { params: { status: 'preparing' } }),
      ]);

      const allOrders = [
        ...(pendingRes.data.data ?? []),
        ...(confirmedRes.data.data ?? []),
        ...(preparingRes.data.data ?? []),
      ];

      setOrders(allOrders);
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (orderId: number, status: string) => {
    try {
      await api.patch(`/restaurant/orders/${orderId}/status`, { status });
      loadOrders();
    } catch {
      toast.error('Failed to update');
    }
  };

  const getElapsedMinutes = (createdAt: string) => {
    const diff = Date.now() - new Date(createdAt).getTime();
    return Math.floor(diff / 60000);
  };

  const getTimerColor = (minutes: number) => {
    if (minutes < 10) return 'bg-green-100 text-green-700';
    if (minutes < 20) return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  const getItemName = (name: { ar: string; en: string } | string) => {
    if (typeof name === 'string') return name;
    return locale === 'ar' ? name.ar : name.en;
  };

  // Defensive: some legacy rows in the DB have addons stored as a
  // (possibly double-encoded) JSON string instead of a real array.
  // This normalizes any shape into a clean array so the UI never crashes.
  const normalizeAddons = (addons: unknown): any[] => {
    let value = addons;
    let attempts = 0;
    // unwrap up to 2 levels of stringified JSON (handles double-encoding)
    while (typeof value === 'string' && attempts < 2) {
      const trimmed = value.trim();
      if (trimmed === '') return [];
      try {
        value = JSON.parse(trimmed);
      } catch {
        return [];
      }
      attempts++;
    }
    return Array.isArray(value) ? value : [];
  };

  const getAddonLabel = (a: any): string => {
    if (a == null) return '';
    if (typeof a === 'number' || typeof a === 'string') return String(a);
    if (typeof a.name === 'object' && a.name) {
      return locale === 'ar' ? a.name.ar : a.name.en;
    }
    return a.name ?? '';
  };

  const TYPE_LABELS: Record<string, string> = {
    dine_in:  locale === 'ar' ? 'صالة'    : 'Dine In',
    takeaway: locale === 'ar' ? 'تيك أوي' : 'Takeaway',
    delivery: locale === 'ar' ? 'دليفري'  : 'Delivery',
  };

  const STATUS_NEXT: Record<string, string> = {
    pending:   'confirmed',
    confirmed: 'preparing',
    preparing: 'ready',
  };

  const STATUS_LABEL: Record<string, { ar: string; en: string }> = {
    confirmed: { ar: 'تأكيد',         en: 'Confirm' },
    preparing: { ar: 'بدء التحضير',   en: 'Start Preparing' },
    ready:     { ar: 'جاهز للتسليم', en: 'Mark Ready' },
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white">

      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ChefHat className="w-6 h-6 text-orange-400" />
          <h1 className="text-lg font-bold">
            {locale === 'ar' ? 'شاشة المطبخ' : 'Kitchen Display'}
          </h1>
          <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
            {locale === 'ar' ? 'متصل' : 'Live'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Filter */}
          <div className="flex gap-1 bg-slate-700 rounded-xl p-1">
            {(['all', 'dine_in', 'takeaway', 'delivery'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  filter === f
                    ? 'bg-orange-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f === 'all'
                  ? (locale === 'ar' ? 'الكل' : 'All')
                  : TYPE_LABELS[f]
                }
              </button>
            ))}
          </div>

          <button
            onClick={loadOrders}
            className="text-slate-400 hover:text-white text-sm"
          >
            {locale === 'ar' ? 'تحديث' : 'Refresh'}
          </button>

          <a href={`/${locale}/dashboard`}
            className="text-slate-400 hover:text-white text-sm"
          >
            ← {locale === 'ar' ? 'الداشبورد' : 'Dashboard'}
          </a>
        </div>
      </div>

      {/* Orders */}
      <div className="p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
            <p className="text-slate-400 text-lg">
              {locale === 'ar' ? 'لا توجد طلبات نشطة' : 'No active orders'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {orders.map(order => {
              const elapsed    = getElapsedMinutes(order.created_at);
              const timerColor = getTimerColor(elapsed);
              const nextStatus = STATUS_NEXT[order.status];
              const nextLabel  = nextStatus ? STATUS_LABEL[nextStatus] : null;

              return (
                <div
                  key={order.id}
                  className={`bg-slate-800 rounded-2xl border overflow-hidden ${
                    order.status === 'preparing'
                      ? 'border-orange-500'
                      : order.status === 'confirmed'
                        ? 'border-blue-500'
                        : 'border-slate-700'
                  }`}
                >
                  {/* Order Header */}
                  <div className={`px-4 py-3 flex items-center justify-between ${
                    order.status === 'preparing'
                      ? 'bg-orange-500/20'
                      : order.status === 'confirmed'
                        ? 'bg-blue-500/20'
                        : 'bg-slate-700/50'
                  }`}>
                    <div>
                      <p className="font-bold text-white">{order.order_number}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-slate-400">
                          {TYPE_LABELS[order.type]}
                        </span>
                        {order.customer_name && (
                          <span className="text-xs text-slate-400">• {order.customer_name}</span>
                        )}
                      </div>
                    </div>
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold ${timerColor}`}>
                      <Clock className="w-3 h-3" />
                      {elapsed}{locale === 'ar' ? 'د' : 'm'}
                    </div>
                  </div>

                  {/* Items */}
                  <div className="p-4 space-y-3">
                    {order.items?.map((item, i) => {
                      const addons = normalizeAddons(item.addons);
                      return (
                        <div key={i} className="flex items-start gap-3">
                          <span className="w-6 h-6 bg-orange-500 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {item.quantity}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-white">
                              {getItemName(item.name)}
                            </p>
                            {addons.length > 0 && (
                              <p className="text-xs text-slate-400 mt-0.5">
                                + {addons.map(getAddonLabel).filter(Boolean).join(', ')}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-xs text-yellow-400 mt-0.5">⚠️ {item.notes}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {order.notes && (
                      <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-2.5">
                        <p className="text-xs text-yellow-400">⚠️ {order.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Action */}
                  {nextLabel && (
                    <div className="px-4 pb-4">
                      <button
                        onClick={() => updateStatus(order.id, nextStatus)}
                        className={`w-full py-2.5 rounded-xl text-sm font-bold transition-all ${
                          nextStatus === 'preparing'
                            ? 'bg-orange-500 hover:bg-orange-600 text-white'
                            : nextStatus === 'ready'
                              ? 'bg-green-500 hover:bg-green-600 text-white'
                              : 'bg-blue-500 hover:bg-blue-600 text-white'
                        }`}
                      >
                        {locale === 'ar' ? nextLabel.ar : nextLabel.en}
                      </button>
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}