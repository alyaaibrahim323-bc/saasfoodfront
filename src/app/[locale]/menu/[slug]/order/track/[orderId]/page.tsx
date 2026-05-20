'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { CheckCircle, Clock, ChefHat, Package, Truck } from 'lucide-react';

interface Order {
  id: number;
  order_number: string;
  status: string;
  type: string;
  total: number;
  items: { name: { ar: string; en: string } | string; quantity: number }[];
  branch: { name: { ar: string; en: string } };
}

const STEPS = [
  { key: 'pending',   icon: Clock,        ar: 'تم الاستلام',    en: 'Received' },
  { key: 'confirmed', icon: CheckCircle,  ar: 'تم التأكيد',     en: 'Confirmed' },
  { key: 'preparing', icon: ChefHat,      ar: 'قيد التحضير',    en: 'Preparing' },
  { key: 'ready',     icon: Package,      ar: 'جاهز',           en: 'Ready' },
  { key: 'delivered', icon: Truck,        ar: 'تم التسليم',     en: 'Delivered' },
];

export default function TrackPage() {
  const locale  = useLocale();
  const params  = useParams();
  const orderId = params.orderId as string;

  const [order, setOrder]       = useState<Order | null>(null);
  const [loading, setLoading]   = useState(true);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    loadOrder();
    const interval = setInterval(loadOrder, 15000);
    return () => clearInterval(interval);
  }, [orderId]);

  const loadOrder = async () => {
    try {
      const res = await api.get(`/orders/track/${orderId}`);
      setOrder(res.data.order);
      setCurrentStep(res.data.current_step - 1);
    } catch {} finally {
      setLoading(false);
    }
  };

  const getName = (name: { ar: string; en: string } | string) => {
    if (typeof name === 'string') return name;
    return locale === 'ar' ? name.ar : name.en;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-slate-500">
          {locale === 'ar' ? 'الطلب غير موجود' : 'Order not found'}
        </p>
      </div>
    );
  }

  const isDelivered = order.status === 'delivered';

  return (
    <div className="min-h-screen bg-slate-50" dir={locale === 'ar' ? 'rtl' : 'ltr'}>

      {/* Header */}
      <div className="bg-orange-500 text-white px-4 py-8 text-center">
        <p className="text-orange-100 text-sm mb-1">
          {locale === 'ar' ? 'رقم الطلب' : 'Order Number'}
        </p>
        <h1 className="text-2xl font-bold">{order.order_number}</h1>
        {isDelivered && (
          <div className="mt-3 flex items-center justify-center gap-2">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium">
              {locale === 'ar' ? 'تم تسليم طلبك!' : 'Order Delivered!'}
            </span>
          </div>
        )}
      </div>

      <div className="max-w-md mx-auto px-4 py-6 space-y-6">

        {/* Progress Steps */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="space-y-4">
            {STEPS.map((step, i) => {
              const isDone    = i <= currentStep;
              const isActive  = i === currentStep;

              return (
                <div key={step.key} className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                    isDone
                      ? 'bg-orange-500 text-white'
                      : 'bg-slate-100 text-slate-400'
                  }`}>
                    <step.icon className={`w-5 h-5 ${isActive ? 'animate-pulse' : ''}`} />
                  </div>
                  <div className="flex-1">
                    <p className={`font-medium text-sm ${isDone ? 'text-slate-800' : 'text-slate-400'}`}>
                      {locale === 'ar' ? step.ar : step.en}
                    </p>
                    {isActive && !isDelivered && (
                      <p className="text-xs text-orange-500 mt-0.5">
                        {locale === 'ar' ? 'الحالة الحالية' : 'Current status'}
                      </p>
                    )}
                  </div>
                  {isDone && (
                    <CheckCircle className="w-5 h-5 text-orange-500 flex-shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Items */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h2 className="font-bold text-slate-800 mb-3">
            {locale === 'ar' ? 'تفاصيل الطلب' : 'Order Details'}
          </h2>
          <div className="space-y-2">
            {order.items?.map((item, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{getName(item.name)}</span>
                <span className="text-slate-400 font-medium">x{item.quantity}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between">
            <span className="font-medium text-slate-600">
              {locale === 'ar' ? 'الإجمالي' : 'Total'}
            </span>
            <span className="font-bold text-orange-500">{order.total} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
          </div>
        </div>

        {/* Auto refresh notice */}
        <p className="text-center text-xs text-slate-400">
          {locale === 'ar'
            ? 'يتم تحديث الصفحة تلقائياً كل 15 ثانية'
            : 'Page auto-refreshes every 15 seconds'
          }
        </p>

      </div>
    </div>
  );
}