'use client';

import { useEffect, useState, useCallback } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import {
  Clock, CheckCircle, ChefHat, Package,
  Truck, XCircle, Banknote, CreditCard, Wifi,
  RefreshCw, Eye, AlertTriangle, Phone,
  MapPin, Hash,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface OrderItem {
  id: number;
  name: { ar: string; en: string } | string;
  quantity: number;
  unit_price: number;
  total: number;
  total_price?: number;
}

interface Order {
  id: number;
  order_number: string;
  type: 'dine_in' | 'takeaway' | 'delivery';
  status: string;
  payment_status: 'paid' | 'unpaid' | 'refunded';
  payment_method: 'cash' | 'card' | 'instapay' | 'vodafone_cash' | 'online';
  total: number;
  subtotal: number;
  customer_name: string | null;
  customer_phone: string | null;
  table_id: number | null;
  delivery_address: string | null;
  notes: string | null;
  snapshot?: string | null;
  created_at: string;
  items: OrderItem[];
}

const STATUS_FLOW: Record<string, string[]> = {
  pending:   ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready:     ['delivered'],
  delivered: [],
  cancelled: [],
};

const ACTIVE_STATUSES = ['pending', 'confirmed', 'preparing', 'ready'];
const NEEDS_MANUAL_CONFIRM = ['card', 'instapay', 'vodafone_cash'];

const statusConfig = (locale: string) => ({
  pending:   { label: locale === 'ar' ? 'انتظار'      : 'Pending',   color: 'bg-amber-100 text-amber-700',   icon: Clock },
  confirmed: { label: locale === 'ar' ? 'مؤكد'        : 'Confirmed', color: 'bg-blue-100 text-blue-700',     icon: CheckCircle },
  preparing: { label: locale === 'ar' ? 'قيد التحضير' : 'Preparing', color: 'bg-orange-100 text-orange-700', icon: ChefHat },
  ready:     { label: locale === 'ar' ? 'جاهز'        : 'Ready',     color: 'bg-green-100 text-green-700',   icon: Package },
  delivered: { label: locale === 'ar' ? 'تم التسليم'  : 'Delivered', color: 'bg-slate-100 text-slate-600',   icon: Truck },
  cancelled: { label: locale === 'ar' ? 'ملغي'        : 'Cancelled', color: 'bg-red-100 text-red-600',       icon: XCircle },
});

const typeConfig = (locale: string) => ({
  dine_in:  { label: locale === 'ar' ? 'صالة'    : 'Dine In',  color: 'bg-purple-100 text-purple-700' },
  takeaway: { label: locale === 'ar' ? 'تيك أوي' : 'Takeaway', color: 'bg-cyan-100 text-cyan-700' },
  delivery: { label: locale === 'ar' ? 'دليفري'  : 'Delivery', color: 'bg-indigo-100 text-indigo-700' },
});

const payConfig = (locale: string) => ({
  cash:          { label: locale === 'ar' ? 'كاش'         : 'Cash',          icon: Banknote,   color: 'text-green-600' },
  card:          { label: locale === 'ar' ? 'فيزا / كارت' : 'Card',          icon: CreditCard, color: 'text-blue-600' },
  instapay:      { label: locale === 'ar' ? 'انستاباي'    : 'InstaPay',      icon: Wifi,       color: 'text-violet-600' },
  vodafone_cash: { label: locale === 'ar' ? 'فودافون كاش' : 'Vodafone Cash', icon: Phone,      color: 'text-red-500' },
  online:        { label: locale === 'ar' ? 'أونلاين'     : 'Online',        icon: Wifi,       color: 'text-violet-600' },
});

export default function OrdersPage() {
  const locale = useLocale();
  const isRtl  = locale === 'ar';

  const statuses = statusConfig(locale);
  const types    = typeConfig(locale);
  const pays     = payConfig(locale);

  const [orders, setOrders]     = useState<Order[]>([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('active');
  const [expanded, setExpanded] = useState<number | null>(null);
  const [updating, setUpdating] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      let params: any = {};
      if (filter === 'active') {
        params.status = 'pending,confirmed,preparing,ready';
      } else if (filter !== 'all') {
        params.status = filter;
      }
      const res  = await api.get('/restaurant/orders', { params });
      const data = res.data.data ?? res.data;
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      toast.error(isRtl ? 'فشل تحميل الطلبات' : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 30_000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  const updateStatus = async (orderId: number, status: string) => {
    setUpdating(orderId);
    try {
      await api.patch(`/restaurant/orders/${orderId}/status`, { status });
      setOrders(prev => {
        const updated = prev.map(o => o.id === orderId ? { ...o, status } : o);
        if (filter === 'active' && !ACTIVE_STATUSES.includes(status)) {
          return updated.filter(o => o.id !== orderId);
        }
        return updated;
      });
      if (expanded === orderId) setExpanded(null);
      toast.success(isRtl ? 'تم تحديث الحالة' : 'Status updated');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'فشل' : 'Failed'));
    } finally {
      setUpdating(null);
    }
  };

  const confirmPayment = async (orderId: number, method?: string) => {
    setUpdating(orderId);
    try {
      await api.patch(`/restaurant/orders/${orderId}/payment`, {
        payment_status: 'paid',
        payment_method: method,
      });
      setOrders(prev => prev.map(o =>
        o.id === orderId
          ? { ...o, payment_status: 'paid', payment_method: (method ?? o.payment_method) as any }
          : o
      ));
      toast.success(isRtl ? 'تم تأكيد الدفع ✅' : 'Payment confirmed ✅');
    } catch {
      toast.error(isRtl ? 'فشل' : 'Failed');
    } finally {
      setUpdating(null);
    }
  };

  const getItemName = (name: OrderItem['name']) => {
    if (typeof name === 'string') return name;
    return isRtl ? name.ar : name.en;
  };

  const getItemTotal = (item: OrderItem) =>
    Number(item.total ?? item.total_price ?? (item.unit_price * item.quantity)).toFixed(2);

  const n = (num: number) => Number(num).toFixed(2);

  const getTransferRef = (notes: string | null) => {
    if (!notes) return null;
    const match = notes.match(/(?:رقم التحويل|Transfer ref)[:\s]+(.+)/i);
    return match?.[1]?.trim() ?? null;
  };

  const filterBtns = ['active', 'all', 'pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];

  return (
    <div className="flex flex-col min-h-screen bg-slate-50" dir={isRtl ? 'rtl' : 'ltr'}>

      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-bold text-slate-800">
          {isRtl ? 'الطلبات' : 'Orders'}
          {orders.length > 0 && (
            <span className="ms-2 text-sm font-normal text-slate-400">({orders.length})</span>
          )}
        </h1>
        <button onClick={loadOrders} className="flex items-center gap-2 text-sm text-slate-500 hover:text-orange-500">
          <RefreshCw className="w-4 h-4" />
          {isRtl ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-slate-100 px-4 py-2 flex gap-2 overflow-x-auto">
        {filterBtns.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`whitespace-nowrap flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filter === f ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {f === 'all' ? (isRtl ? 'الكل' : 'All')
              : f === 'active' ? (isRtl ? '🔴 النشطة' : '🔴 Active')
              : statuses[f as keyof typeof statuses]?.label}
          </button>
        ))}
      </div>

      {/* Orders */}
      <div className="flex-1 p-4">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <Package className="w-12 h-12 text-slate-200 mb-3" />
            <p className="text-slate-400">
              {filter === 'active' ? (isRtl ? '✅ لا توجد طلبات نشطة' : '✅ No active orders')
                : (isRtl ? 'لا توجد طلبات' : 'No orders')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {orders.map(order => {
              const statusCfg     = statuses[order.status as keyof typeof statuses];
              const StatusIcon    = statusCfg?.icon;
              const typeCfg       = types[order.type as keyof typeof types];
              const payCfg        = pays[order.payment_method as keyof typeof pays];
              const PayIcon       = payCfg?.icon;
              const nextStatuses  = STATUS_FLOW[order.status] ?? [];
              const isUpdating    = updating === order.id;
              const isExpanded    = expanded === order.id;
              const transferRef   = getTransferRef(order.notes);
              const needsPayConfirm = order.payment_status === 'unpaid' &&
                NEEDS_MANUAL_CONFIRM.includes(order.payment_method);

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${
                    needsPayConfirm && order.status !== 'cancelled'
                      ? 'border-amber-300 ring-1 ring-amber-200'
                      : 'border-slate-100'
                  }`}
                >
                  {/* Payment Alert Bar */}
                  {needsPayConfirm && order.status !== 'cancelled' && (
                    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                      <p className="text-xs text-amber-700 font-medium flex-1">
                        {isRtl ? `انتظار تأكيد — ${payCfg?.label}` : `Awaiting confirm — ${payCfg?.label}`}
                      </p>
                      {transferRef && (
                        <span className="flex items-center gap-1 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-lg font-mono">
                          <Hash className="w-3 h-3" />{transferRef}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="p-4 space-y-3">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-slate-800 text-sm font-mono">{order.order_number}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {new Date(order.created_at).toLocaleTimeString(
                            isRtl ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span className={`text-xs px-2 py-1 rounded-lg ${typeCfg?.color}`}>{typeCfg?.label}</span>
                        <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg ${statusCfg?.color}`}>
                          {StatusIcon && <StatusIcon className="w-3 h-3" />}
                          {statusCfg?.label}
                        </span>
                      </div>
                    </div>

                    {/* Customer */}
                    {(order.customer_name || order.customer_phone) && (
                      <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-1.5 flex items-center gap-2">
                        <Phone className="w-3 h-3 text-slate-400 flex-shrink-0" />
                        {order.customer_name && <span className="font-medium">{order.customer_name}</span>}
                        {order.customer_phone && <span className="text-slate-400">{order.customer_phone}</span>}
                      </div>
                    )}

                    {order.table_id && (
                      <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-1.5">
                        {isRtl ? `🪑 طاولة ${order.table_id}` : `🪑 Table ${order.table_id}`}
                      </div>
                    )}

                    {order.delivery_address && (
                      <div className="text-xs text-slate-600 bg-indigo-50 rounded-lg px-3 py-1.5 flex items-start gap-1.5">
                        <MapPin className="w-3 h-3 text-indigo-400 flex-shrink-0 mt-0.5" />
                        <span>{order.delivery_address}</span>
                      </div>
                    )}

                    {/* Items */}
                    <div className="space-y-1">
                      {order.items?.slice(0, 3).map((item, i) => (
                        <div key={i} className="flex justify-between text-xs">
                          <span className="text-slate-700">{getItemName(item.name)}</span>
                          <span className="text-slate-400">×{item.quantity}</span>
                        </div>
                      ))}
                      {(order.items?.length ?? 0) > 3 && (
                        <p className="text-xs text-slate-400">+{order.items.length - 3} {isRtl ? 'أخرى' : 'more'}</p>
                      )}
                    </div>

                    {/* Total + Payment */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="font-bold text-orange-500 text-sm">
                        {n(order.total)} {isRtl ? 'ج.م' : 'EGP'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {PayIcon && <PayIcon className={`w-3.5 h-3.5 ${payCfg?.color}`} />}
                        <span className={`text-xs px-2 py-1 rounded-lg ${
                          order.payment_status === 'paid' ? 'bg-green-100 text-green-700'
                            : order.payment_status === 'refunded' ? 'bg-purple-100 text-purple-700'
                            : 'bg-red-100 text-red-600'
                        }`}>
                          {order.payment_status === 'paid' ? (isRtl ? 'مدفوع ✅' : 'Paid ✅')
                            : order.payment_status === 'refunded' ? (isRtl ? 'مسترد' : 'Refunded')
                            : (isRtl ? 'غير مدفوع' : 'Unpaid')}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="space-y-2">

                      {/* Status Transitions */}
                      {nextStatuses.length > 0 && (
                        <div className="flex gap-2">
                          {nextStatuses.map(next => {
                            const nextCfg = statuses[next as keyof typeof statuses];
                            return (
                              <button
                                key={next}
                                onClick={() => updateStatus(order.id, next)}
                                disabled={isUpdating}
                                className={`flex-1 py-2 rounded-xl text-xs font-medium transition-all disabled:opacity-50 ${
                                  next === 'cancelled'
                                    ? 'bg-red-50 text-red-500 hover:bg-red-100'
                                    : 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                                }`}
                              >
                                {isUpdating ? '...' : nextCfg?.label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Confirm Payment (card / instapay / vodafone) */}
                      {needsPayConfirm && (
                        <div className="space-y-1.5">
                          <button
                            onClick={() => confirmPayment(order.id, order.payment_method)}
                            disabled={isUpdating}
                            className="w-full py-2.5 bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"
                          >
                            {isUpdating
                              ? <div className="animate-spin w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                              : <>✅ {isRtl ? `تأكيد — ${payCfg?.label}` : `Confirm — ${payCfg?.label}`}</>
                            }
                          </button>
                          {order.payment_method !== 'cash' && (
                            <button
                              onClick={() => confirmPayment(order.id, 'cash')}
                              disabled={isUpdating}
                              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              {isRtl ? 'دفع كاش بدلاً' : 'Paid cash instead'}
                            </button>
                          )}
                        </div>
                      )}

                      {/* Payment Proof — يظهر في الكارت مباشرة */}
                      {order.snapshot && order.payment_status === 'unpaid' && (
                        <a
                          href={`${process.env.NEXT_PUBLIC_API_URL}${order.snapshot}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-all"
                        >
                          🖼️ {isRtl ? 'عرض إيصال التحويل' : 'View Transfer Receipt'}
                        </a>
                      )}

                      {/* Cash collect — اتشال لأن الكاش دايماً paid فوراً */}

                      {/* Expand */}
                      <button
                        onClick={() => setExpanded(isExpanded ? null : order.id)}
                        className="w-full flex items-center justify-center gap-1.5 py-2 bg-slate-50 text-slate-500 hover:bg-slate-100 rounded-xl text-xs font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {isExpanded ? (isRtl ? 'إخفاء' : 'Hide') : (isRtl ? 'التفاصيل' : 'Details')}
                      </button>
                    </div>

                    {/* Expanded Details */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 pt-3 space-y-2">
                        {order.items?.map((item, i) => (
                          <div key={i} className="flex justify-between text-xs">
                            <span className="text-slate-700">{getItemName(item.name)} × {item.quantity}</span>
                            <span className="text-slate-500">{getItemTotal(item)} {isRtl ? 'ج.م' : 'EGP'}</span>
                          </div>
                        ))}
                        <div className="flex justify-between text-xs font-bold border-t pt-2">
                          <span>{isRtl ? 'الإجمالي' : 'Total'}</span>
                          <span className="text-orange-500">{n(order.total)} {isRtl ? 'ج.م' : 'EGP'}</span>
                        </div>
                        {transferRef && (
                          <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            <Hash className="w-3.5 h-3.5 text-amber-500" />
                            <div>
                              <p className="text-xs text-amber-600 font-medium">
                                {isRtl ? 'رقم عملية التحويل' : 'Transfer Reference'}
                              </p>
                              <p className="text-xs font-mono text-amber-800">{transferRef}</p>
                            </div>
                          </div>
                        )}
                        {/* Payment Proof Screenshot */}
                        {order.snapshot && (
                          <a
                            href={`${process.env.NEXT_PUBLIC_API_URL}${order.snapshot}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 hover:bg-amber-100 transition-all"
                          >
                            <span className="text-base">🖼️</span>
                            <div>
                              <p className="text-xs text-amber-600 font-medium">
                                {isRtl ? 'إيصال التحويل' : 'Transfer Receipt'}
                              </p>
                              <p className="text-xs text-amber-500">
                                {isRtl ? 'اضغط لعرض الصورة' : 'Click to view image'}
                              </p>
                            </div>
                          </a>
                        )}
                        {order.notes && !transferRef && (
                          <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-2">📝 {order.notes}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}