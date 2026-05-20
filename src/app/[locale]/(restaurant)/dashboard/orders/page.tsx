'use client';

import { useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Clock, CheckCircle, ChefHat, Package, Truck, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface Order {
  id: number;
  order_number: string;
  type: string;
  status: string;
  payment_status: string;
  total: number;
  customer_name: string | null;
  customer_phone: string | null;
  created_at: string;
  items: { name: { ar: string; en: string } | string; quantity: number }[];
}

const NEXT_STATUS: Record<string, string> = {
  pending:   'confirmed',
  confirmed: 'preparing',
  preparing: 'ready',
  ready:     'delivered',
};

export default function OrdersPage() {
  const t      = useTranslations('orders');
  const locale = useLocale();
  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('all');

  const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    pending:   { label: locale === 'ar' ? 'انتظار'      : 'Pending',   color: 'bg-yellow-100 text-yellow-700', icon: Clock },
    confirmed: { label: locale === 'ar' ? 'مؤكد'        : 'Confirmed', color: 'bg-blue-100 text-blue-700',    icon: CheckCircle },
    preparing: { label: locale === 'ar' ? 'قيد التحضير' : 'Preparing', color: 'bg-orange-100 text-orange-700',icon: ChefHat },
    ready:     { label: locale === 'ar' ? 'جاهز'        : 'Ready',     color: 'bg-green-100 text-green-700',  icon: Package },
    delivered: { label: locale === 'ar' ? 'تم التسليم'  : 'Delivered', color: 'bg-slate-100 text-slate-700',  icon: Truck },
    cancelled: { label: locale === 'ar' ? 'ملغي'        : 'Cancelled', color: 'bg-red-100 text-red-700',      icon: XCircle },
  };

  const TYPE_LABELS: Record<string, string> = {
    dine_in:  locale === 'ar' ? 'صالة'    : 'Dine In',
    takeaway: locale === 'ar' ? 'تيك أوي' : 'Takeaway',
    delivery: locale === 'ar' ? 'دليفري'  : 'Delivery',
  };

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, [filter]);

  const loadOrders = async () => {
    try {
      const params = filter !== 'all' ? { status: filter } : {};
      const res = await api.get('/restaurant/orders', { params });
      setOrders(res.data.data ?? res.data);
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (orderId: number, status: string) => {
    try {
      await api.patch(`/restaurant/orders/${orderId}/status`, { status });
      toast.success(locale === 'ar' ? 'تم تحديث الحالة' : 'Status updated');
      loadOrders();
    } catch {
      toast.error('Failed to update');
    }
  };

  const getItemName = (name: { ar: string; en: string } | string) => {
    if (typeof name === 'string') return name;
    return locale === 'ar' ? name.ar : name.en;
  };

  const filters = ['all', 'pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">{t('title')}</h1>
        <button
          onClick={loadOrders}
          className="text-sm text-orange-500 hover:text-orange-600 font-medium"
        >
          {locale === 'ar' ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2 flex-nowrap">
        {filters.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`whitespace-nowrap flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filter === f
                ? 'bg-orange-500 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f === 'all' ? (locale === 'ar' ? 'الكل' : 'All') : STATUS_CONFIG[f]?.label}
          </button>
        ))}
      </div>

      {/* Orders */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
          <p className="text-slate-400">{locale === 'ar' ? 'لا توجد طلبات' : 'No orders'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map(order => {
            const statusCfg  = STATUS_CONFIG[order.status];
            const StatusIcon = statusCfg?.icon;
            const nextStatus = NEXT_STATUS[order.status];

            return (
              <div key={order.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-800 text-sm">{order.order_number}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {new Date(order.created_at).toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', {
                        hour: '2-digit', minute: '2-digit'
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-lg">
                      {TYPE_LABELS[order.type]}
                    </span>
                    <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg ${statusCfg?.color}`}>
                      {StatusIcon && <StatusIcon className="w-3 h-3" />}
                      {statusCfg?.label}
                    </span>
                  </div>
                </div>

                {order.customer_name && (
                  <div className="text-sm text-slate-600">
                    <span className="font-medium">{order.customer_name}</span>
                    {order.customer_phone && (
                      <span className="text-slate-400 mx-2">{order.customer_phone}</span>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  {order.items?.slice(0, 3).map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">{getItemName(item.name)}</span>
                      <span className="text-slate-400">x{item.quantity}</span>
                    </div>
                  ))}
                  {order.items?.length > 3 && (
                    <p className="text-xs text-slate-400">
                      +{order.items.length - 3} {locale === 'ar' ? 'أصناف أخرى' : 'more items'}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="font-bold text-orange-500">{order.total} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                  <span className={`text-xs px-2 py-1 rounded-lg ${
                    order.payment_status === 'paid'
                      ? 'bg-green-100 text-green-600'
                      : 'bg-red-100 text-red-500'
                  }`}>
                    {order.payment_status === 'paid'
                      ? (locale === 'ar' ? 'مدفوع' : 'Paid')
                      : (locale === 'ar' ? 'غير مدفوع' : 'Unpaid')
                    }
                  </span>
                </div>

                {nextStatus && (
                  <button
                    onClick={() => updateStatus(order.id, nextStatus)}
                    className="w-full bg-orange-50 hover:bg-orange-100 text-orange-600 py-2 rounded-xl text-sm font-medium transition-all"
                  >
                    {STATUS_CONFIG[nextStatus]?.label} ←
                  </button>
                )}

              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}