'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { CheckCircle, Clock, ChefHat, Package, Bike, XCircle } from 'lucide-react';

interface Order {
  id: number;
  status: string;
  payment_status: string;
  payment_method: string;
  total_amount: number;
  order_type: string;
  created_at: string;
  items: any[];
}

const STATUS_STEPS = {
  pending:   0,
  confirmed: 1,
  preparing: 2,
  ready:     3,
  delivered: 4,
};

export default function TrackOrderPage() {
  const locale       = useLocale();
  const params       = useParams();
  const searchParams = useSearchParams();
  const orderId      = params.orderId as string;
  const slug         = params.slug as string;
  const isRtl        = locale === 'ar';
  const paymentResult = searchParams.get('payment');

  const [order, setOrder]       = useState<Order | null>(null);
  const [loading, setLoading]   = useState(true);
  const [restaurant, setRestaurant] = useState<any>(null);

  useEffect(() => {
    loadOrder();
    loadRestaurant();
    // Poll every 15 seconds
    const interval = setInterval(loadOrder, 15000);
    return () => clearInterval(interval);
  }, [orderId]);

const loadOrder = async () => {
  try {
    const res = await api.get(`/customer/orders/${orderId}`);
    setOrder(res.data.order);
  } catch (err: any) {
    console.error('Error:', err?.response?.data);
  } finally {
    setLoading(false);
  }
};

  const loadRestaurant = async () => {
    try {
      const res = await api.get(`/menu/${slug}`);
      setRestaurant(res.data.restaurant);
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-slate-400">Order not found</p>
      </div>
    );
  }

  const pc          = restaurant?.primary_color ?? '#f97316';
  const currentStep = STATUS_STEPS[order.status as keyof typeof STATUS_STEPS] ?? 0;

  const steps = [
    { icon: CheckCircle, label: isRtl ? 'تم الاستلام' : 'Received',   step: 0 },
    { icon: CheckCircle, label: isRtl ? 'تم التأكيد' : 'Confirmed',   step: 1 },
    { icon: ChefHat,     label: isRtl ? 'قيد التحضير' : 'Preparing',  step: 2 },
    { icon: Package,     label: isRtl ? 'جاهز' : 'Ready',             step: 3 },
    { icon: Bike,        label: isRtl ? 'تم التسليم' : 'Delivered',   step: 4 },
  ];

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-gray-50 pb-10" style={{ fontFamily: isRtl ? 'Cairo, sans-serif' : 'Inter, sans-serif' }}>

      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-4 py-5 text-center">
        <h1 className="font-bold text-slate-800 text-lg">
          {isRtl ? 'تتبع طلبك' : 'Track Your Order'}
        </h1>
        <p className="text-slate-400 text-sm mt-1">#{order.id}</p>
      </div>

      <div className="max-w-md mx-auto p-4 space-y-4">

        {/* Payment Result Banner */}
        {paymentResult === 'success' && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-green-500 flex-shrink-0" />
            <div>
              <p className="font-bold text-green-800 text-sm">
                {isRtl ? 'تم الدفع بنجاح!' : 'Payment Successful!'}
              </p>
              <p className="text-green-600 text-xs mt-0.5">
                {isRtl ? 'تم تأكيد طلبك' : 'Your order is confirmed'}
              </p>
            </div>
          </div>
        )}

        {paymentResult === 'failed' && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center gap-3">
            <XCircle className="w-6 h-6 text-red-500 flex-shrink-0" />
            <div>
              <p className="font-bold text-red-800 text-sm">
                {isRtl ? 'فشل الدفع' : 'Payment Failed'}
              </p>
              <p className="text-red-600 text-xs mt-0.5">
                {isRtl ? 'يمكنك الدفع كاش عند الاستلام' : 'You can pay cash on delivery'}
              </p>
            </div>
          </div>
        )}

        {/* Status Card */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6">
          <div className="text-center mb-6">
            {order.status === 'cancelled' ? (
              <>
                <XCircle className="w-16 h-16 text-red-400 mx-auto mb-2" />
                <p className="font-bold text-red-600 text-lg">
                  {isRtl ? 'تم إلغاء الطلب' : 'Order Cancelled'}
                </p>
              </>
            ) : order.status === 'delivered' ? (
              <>
                <CheckCircle className="w-16 h-16 mx-auto mb-2" style={{ color: pc }} />
                <p className="font-bold text-lg" style={{ color: pc }}>
                  {isRtl ? 'تم التسليم!' : 'Delivered!'}
                </p>
              </>
            ) : (
              <>
                <Clock className="w-16 h-16 text-orange-400 mx-auto mb-2 animate-pulse" />
                <p className="font-bold text-slate-800 text-lg">
                  {isRtl ? 'طلبك قيد التنفيذ' : 'Your order is being processed'}
                </p>
              </>
            )}
          </div>

          {/* Progress Steps */}
          {order.status !== 'cancelled' && (
            <div className="relative">
              {/* Line */}
              <div className="absolute top-5 insetInlineStart-5 insetInlineEnd-5 h-0.5 bg-slate-200" />
              <div
                className="absolute top-5 insetInlineStart-5 h-0.5 transition-all duration-500"
                style={{ width: `${(currentStep / 4) * 100}%`, backgroundColor: pc }}
              />

              <div className="relative flex justify-between">
                {steps.map(({ icon: Icon, label, step }) => (
                  <div key={step} className="flex flex-col items-center gap-2">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 bg-white"
                      style={step <= currentStep
                        ? { borderColor: pc, backgroundColor: pc }
                        : { borderColor: '#e2e8f0' }
                      }
                    >
                      <Icon className="w-5 h-5" color={step <= currentStep ? '#fff' : '#94a3b8'} />
                    </div>
                    <span className="text-xs text-center text-slate-500 max-w-12">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Order Details */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3">
          <h2 className="font-bold text-slate-800">
            {isRtl ? 'تفاصيل الطلب' : 'Order Details'}
          </h2>

          <div className="flex justify-between text-sm">
            <span className="text-slate-500">{isRtl ? 'رقم الطلب' : 'Order ID'}</span>
            <span className="font-medium text-slate-800">#{order.id}</span>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-slate-500">{isRtl ? 'نوع الطلب' : 'Order Type'}</span>
            <span className="font-medium text-slate-800">
              {order.order_type === 'dine_in'
                ? (isRtl ? 'صالة' : 'Dine In')
                : order.order_type === 'takeaway'
                ? (isRtl ? 'تيك أوي' : 'Takeaway')
                : (isRtl ? 'توصيل' : 'Delivery')
              }
            </span>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-slate-500">{isRtl ? 'طريقة الدفع' : 'Payment'}</span>
            <span className={`font-medium ${order.payment_status === 'paid' ? 'text-green-600' : 'text-slate-800'}`}>
              {order.payment_method === 'online'
                ? (order.payment_status === 'paid'
                  ? (isRtl ? '✅ أونلاين' : '✅ Online')
                  : (isRtl ? '⏳ أونلاين' : '⏳ Online'))
                : (isRtl ? 'كاش' : 'Cash')
              }
            </span>
          </div>

          <div className="flex justify-between text-sm font-bold border-t border-slate-100 pt-3">
            <span className="text-slate-800">{isRtl ? 'الإجمالي' : 'Total'}</span>
            <span style={{ color: pc }}>{order.total_amount} {restaurant?.currency_symbol}</span>
          </div>
        </div>

        {/* Auto refresh notice */}
        <p className="text-center text-xs text-slate-400">
          {isRtl ? 'يتحدث تلقائياً كل 15 ثانية' : 'Auto-refreshes every 15 seconds'}
        </p>

      </div>
    </div>
  );
}