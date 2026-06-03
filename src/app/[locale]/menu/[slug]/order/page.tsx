'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Minus, Plus, Trash2, ChevronLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCartStore } from '@/store/cartStore';

interface CartItem {
  id: number;
  name: { ar: string; en: string };
  price: number;
  quantity: number;
  addons: { id: number; name: { ar: string; en: string }; price: number }[];
  notes: string;
}

export default function OrderPage() {
  const locale       = useLocale();
  const params       = useParams();
  const searchParams = useSearchParams();
  const router       = useRouter();
  const slug         = params.slug as string;
  const tableToken   = searchParams.get('table');

  const [cart, setCart]               = useState<CartItem[]>([]);
  const [restaurant, setRestaurant]   = useState<any>(null);
  const [orderType, setOrderType]     = useState<'dine_in' | 'takeaway' | 'delivery'>(
    tableToken ? 'dine_in' : 'takeaway'
  );
  const [phone, setPhone]             = useState('');
  const [name, setName]               = useState('');
  const [address, setAddress]         = useState('');
  const [promoCode, setPromoCode]     = useState('');
  const [discount, setDiscount]       = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [placing, setPlacing]         = useState(false);
  const [customerInfo, setCustomerInfo] = useState<any>(null);

useEffect(() => {
  const { items, setTenant } = useCartStore.getState();
  setTenant(slug);
  setCart(items.map(i => ({
    id: i.id,
    name: i.name,
    price: i.price,
    quantity: i.quantity,
    addons: i.addons,
    notes: i.notes,
  })));
  loadRestaurant();
}, [slug]);

  const loadRestaurant = async () => {
    try {
      const res = await api.get(`/menu/${slug}`);
      setRestaurant(res.data.restaurant);
    } catch {}
  };

  const lookupCustomer = async () => {
    if (!phone || phone.length < 8) return;
    try {
      const res = await api.post('/orders/customer-info', {
        phone,
        tenant_slug: slug,
      });
      if (res.data.exists) {
        setCustomerInfo(res.data);
        setName(res.data.name ?? '');
        toast.success(locale === 'ar' ? 'مرحباً بك مجدداً!' : 'Welcome back!');
      }
    } catch {}
  };

  const applyPromo = async () => {
    if (!promoCode) return;
    try {
      const res = await api.post('/onboarding/validate-promo', { code: promoCode });
      if (res.data.valid) {
        const disc = res.data.discount_type === 'percentage'
          ? subtotal * (res.data.discount_value / 100)
          : res.data.discount_value;
        setDiscount(disc);
        setPromoApplied(true);
        toast.success(locale === 'ar' ? 'تم تطبيق الكود!' : 'Promo applied!');
      }
    } catch {
      toast.error(locale === 'ar' ? 'كود غير صحيح' : 'Invalid promo code');
    }
  };

  const updateQty = (id: number, delta: number) => {
    setCart(prev => prev
      .map(c => c.id === id ? { ...c, quantity: c.quantity + delta } : c)
      .filter(c => c.quantity > 0)
    );
  };

  const getName = (name: { ar: string; en: string } | string) => {
    if (typeof name === 'string') return name;
    return locale === 'ar' ? name.ar : name.en;
  };

  const subtotal    = cart.reduce((sum, c) =>
    sum + (c.price + c.addons.reduce((s, a) => s + a.price, 0)) * c.quantity, 0
  );
  const taxRate     = restaurant?.tax_rate ?? 0;
  const taxAmount   = restaurant?.tax_type === 'exclusive' ? subtotal * (taxRate / 100) : 0;
  const deliveryFee = orderType === 'delivery' ? 25 : 0;
  const total       = subtotal + taxAmount + deliveryFee - discount;

  const placeOrder = async () => {
    if (cart.length === 0) {
      toast.error(locale === 'ar' ? 'السلة فارغة' : 'Cart is empty');
      return;
    }
    if (!phone && orderType !== 'dine_in') {
      toast.error(locale === 'ar' ? 'رقم الهاتف مطلوب' : 'Phone number required');
      return;
    }

    setPlacing(true);
    try {
      const res = await api.post('/orders', {
        tenant_slug:      slug,
        branch_id:        1,
        type:             orderType,
        table_token:      tableToken ?? undefined,
        items:            cart.map(c => ({
          menu_item_id: c.id,
          quantity:     c.quantity,
          addons:       c.addons,
          notes:        c.notes,
        })),
        customer_phone:   phone || undefined,
        customer_name:    name || undefined,
        delivery_address: address || undefined,
        promo_code:       promoApplied ? promoCode : undefined,
      });

      sessionStorage.removeItem(`cart_${slug}`);
      toast.success(locale === 'ar' ? 'تم إرسال طلبك!' : 'Order placed!');
      router.push(`/${locale}/menu/${slug}/track/${res.data.order.order_number}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50" dir={locale === 'ar' ? 'rtl' : 'ltr'}>

      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="text-slate-500 hover:text-slate-700"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-slate-800 text-lg">
            {locale === 'ar' ? 'تأكيد الطلب' : 'Order Summary'}
          </h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4 pb-32">

        {/* Order Type */}
        {!tableToken && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
            <h2 className="font-bold text-slate-800 mb-3">
              {locale === 'ar' ? 'نوع الطلب' : 'Order Type'}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {(['takeaway', 'delivery'] as const).map(type => (
                <button
                  key={type}
                  onClick={() => setOrderType(type)}
                  className={`py-3 rounded-xl text-sm font-medium border-2 transition-all ${
                    orderType === type
                      ? 'border-orange-500 bg-orange-50 text-orange-600'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {type === 'takeaway'
                    ? (locale === 'ar' ? '🥡 تيك أوي' : '🥡 Takeaway')
                    : (locale === 'ar' ? '🛵 دليفري' : '🛵 Delivery')
                  }
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <h2 className="font-bold text-slate-800 mb-3">
            {locale === 'ar' ? 'الأصناف' : 'Items'}
          </h2>
          <div className="space-y-4">
            {cart.map(item => (
              <div key={item.id} className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800 text-sm">{getName(item.name)}</p>
                  {item.addons.length > 0 && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      + {item.addons.map(a => getName(a.name)).join(', ')}
                    </p>
                  )}
                  <p className="text-sm font-bold text-orange-500 mt-1">
                    {((item.price + item.addons.reduce((s, a) => s + a.price, 0)) * item.quantity).toFixed(2)} {restaurant?.currency_symbol}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQty(item.id, -1)}
                    className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center"
                  >
                    {item.quantity === 1 ? <Trash2 className="w-3 h-3 text-red-400" /> : <Minus className="w-3 h-3" />}
                  </button>
                  <span className="w-5 text-center text-sm font-medium">{item.quantity}</span>
                  <button
                    onClick={() => updateQty(item.id, 1)}
                    className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Customer Info */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
          <h2 className="font-bold text-slate-800">
            {locale === 'ar' ? 'بيانات العميل' : 'Customer Info'}
          </h2>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
            </label>
            <div className="flex gap-2">
              <input
                value={phone}
                onChange={e => setPhone(e.target.value)}
                onBlur={lookupCustomer}
                className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                placeholder="01000000000"
                type="tel"
              />
            </div>
          </div>

          {customerInfo?.addresses?.length > 0 && orderType === 'delivery' && (
            <div>
              <label className="text-sm text-slate-600 mb-1 block">
                {locale === 'ar' ? 'اختر عنواناً' : 'Select Address'}
              </label>
              <div className="space-y-2">
                {customerInfo.addresses.map((addr: any) => (
                  <button
                    key={addr.id}
                    onClick={() => setAddress(addr.address)}
                    className={`w-full text-start p-3 rounded-xl border text-sm transition-all ${
                      address === addr.address
                        ? 'border-orange-400 bg-orange-50'
                        : 'border-slate-200'
                    }`}
                  >
                    <p className="font-medium text-slate-700">{addr.label}</p>
                    <p className="text-xs text-slate-400">{addr.address}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {orderType === 'delivery' && (
            <div>
              <label className="text-sm text-slate-600 mb-1 block">
                {locale === 'ar' ? 'العنوان' : 'Address'}
              </label>
              <input
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                placeholder={locale === 'ar' ? 'العنوان بالتفصيل...' : 'Full address...'}
              />
            </div>
          )}
        </div>

        {/* Promo Code */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <h2 className="font-bold text-slate-800 mb-3">
            {locale === 'ar' ? 'كود الخصم' : 'Promo Code'}
          </h2>
          <div className="flex gap-2">
            <input
              value={promoCode}
              onChange={e => setPromoCode(e.target.value.toUpperCase())}
              disabled={promoApplied}
              className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400 uppercase"
              placeholder="WELCOME20"
            />
            <button
              onClick={applyPromo}
              disabled={promoApplied}
              className="bg-orange-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-sm font-medium"
            >
              {promoApplied
                ? (locale === 'ar' ? '✓' : '✓')
                : (locale === 'ar' ? 'تطبيق' : 'Apply')
              }
            </button>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-2">
          <h2 className="font-bold text-slate-800 mb-3">
            {locale === 'ar' ? 'ملخص الطلب' : 'Order Summary'}
          </h2>
          <div className="flex justify-between text-sm text-slate-600">
            <span>{locale === 'ar' ? 'المجموع' : 'Subtotal'}</span>
            <span>{subtotal.toFixed(2)} {restaurant?.currency_symbol}</span>
          </div>
          {taxAmount > 0 && (
            <div className="flex justify-between text-sm text-slate-600">
              <span>{locale === 'ar' ? `ضريبة ${taxRate}%` : `Tax ${taxRate}%`}</span>
              <span>{taxAmount.toFixed(2)} {restaurant?.currency_symbol}</span>
            </div>
          )}
          {deliveryFee > 0 && (
            <div className="flex justify-between text-sm text-slate-600">
              <span>{locale === 'ar' ? 'رسوم التوصيل' : 'Delivery Fee'}</span>
              <span>{deliveryFee.toFixed(2)} {restaurant?.currency_symbol}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>{locale === 'ar' ? 'خصم' : 'Discount'}</span>
              <span>-{discount.toFixed(2)} {restaurant?.currency_symbol}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-slate-800 pt-2 border-t border-slate-100">
            <span>{locale === 'ar' ? 'الإجمالي' : 'Total'}</span>
            <span className="text-orange-500">{total.toFixed(2)} {restaurant?.currency_symbol}</span>
          </div>
        </div>

      </div>

      {/* Place Order Button */}
      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 p-4">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={placeOrder}
            disabled={placing || cart.length === 0}
            className="w-full text-white py-4 rounded-2xl font-bold disabled:opacity-50 transition-all"
            style={{ backgroundColor: restaurant?.primary_color ?? '#FF6B35' }}
          >
            {placing
              ? (locale === 'ar' ? 'جاري الإرسال...' : 'Placing order...')
              : (locale === 'ar' ? `تأكيد الطلب • ${total.toFixed(2)} ${restaurant?.currency_symbol}` : `Place Order • ${total.toFixed(2)} ${restaurant?.currency_symbol}`)
            }
          </button>
        </div>
      </div>

    </div>
  );
}