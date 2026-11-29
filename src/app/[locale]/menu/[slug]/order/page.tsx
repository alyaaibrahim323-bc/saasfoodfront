'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useCartStore } from '@/store/cartStore';
import { ArrowLeft, Trash2, Plus, Minus, Tag, Loader, Upload, Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';

interface Restaurant {
  id: number;
  name: string;
  slug: string;
  primary_color: string;
  currency_symbol: string;
  tax_rate: number;
  tax_type: string;
  service_fee_rate: number;
  service_fee_on_dine_in_only: boolean;
  paymob_enabled: boolean;
  instapay_number?: string;
  vodafone_cash_number?: string;
}

type PaymentMethod = 'cash' | 'online' | 'instapay' | 'vodafone_cash';
const TRANSFER_METHODS: PaymentMethod[] = ['instapay', 'vodafone_cash'];

export default function OrderPage() {
  const locale       = useLocale();
  const params       = useParams();
  const router       = useRouter();
  const searchParams = useSearchParams();
  const slug         = params.slug as string;
  const tableToken   = searchParams.get('table');
  const isRtl        = locale === 'ar';

  const { items: cart, updateQty, removeItem, clearCart, getTotal } = useCartStore();

  const [restaurant, setRestaurant]   = useState<Restaurant | null>(null);
  const [loading, setLoading]         = useState(true);
  const [placing, setPlacing]         = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);
  const [promoCode, setPromoCode]     = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [discount, setDiscount]       = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [copied, setCopied]           = useState(false);

  // Proof upload
  const [proofFile, setProofFile]       = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [proofUploading, setProofUploading] = useState(false);

  // Customer info
  const [phone, setPhone]     = useState('');
  const [name, setName]       = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes]     = useState('');
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | 'delivery'>(
    tableToken ? 'dine_in' : 'delivery'
  );

  useEffect(() => { loadRestaurant(); }, [slug]);

  const loadRestaurant = async () => {
    try {
      const res = await api.get(`/menu/${slug}`);
      setRestaurant(res.data.restaurant);
    } catch {} finally {
      setLoading(false);
    }
  };

  const getName = (name: any) => {
    if (!name) return '';
    if (typeof name === 'string') return name;
    return isRtl ? name.ar : name.en;
  };

  const subtotal     = getTotal();
  const discountAmt  = discount;
  const taxRate      = restaurant?.tax_rate ?? 0;
  const taxAmt       = restaurant?.tax_type === 'exclusive' ? (subtotal - discountAmt) * taxRate / 100 : 0;
  const serviceFee   = (restaurant?.service_fee_rate ?? 0) > 0 && (orderType === 'dine_in' || !restaurant?.service_fee_on_dine_in_only)
    ? (subtotal - discountAmt) * (restaurant?.service_fee_rate ?? 0) / 100
    : 0;
  const total        = subtotal - discountAmt + taxAmt + serviceFee;

  const handleProofSelect = (file: File) => {
    setProofFile(file);
    const reader = new FileReader();
    reader.onload = e => setProofPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const uploadProof = async (orderId: number, file: File) => {
    setProofUploading(true);
    try {
      const formData = new FormData();
      formData.append('proof', file);
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/${slug}/orders/${orderId}/payment-proof`,
        { method: 'POST', body: formData }
      );
    } catch {
      toast.error(isRtl ? 'فشل رفع الصورة' : 'Upload failed');
    } finally {
      setProofUploading(false);
    }
  };

  const copyNumber = (num: string) => {
    navigator.clipboard.writeText(num);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(isRtl ? 'تم النسخ' : 'Copied!');
  };

  const applyPromo = async () => {
    if (!promoCode) return;
    setPromoLoading(true);
    try {
      const res = await api.post('/customer/validate-promo', {
        code: promoCode,
        tenant_slug: slug,
        amount: subtotal,
      });
      setDiscount(res.data.discount_amount);
      setPromoApplied(true);
      toast.success(isRtl ? 'تم تطبيق الكود' : 'Promo code applied');
    } catch {
      toast.error(isRtl ? 'كود غير صحيح' : 'Invalid promo code');
    } finally {
      setPromoLoading(false);
    }
  };

  const placeOrder = async () => {
    if (cart.length === 0) {
      toast.error(isRtl ? 'السلة فارغة' : 'Cart is empty');
      return;
    }
    if (orderType !== 'dine_in' && !phone) {
      toast.error(isRtl ? 'أدخل رقم الهاتف' : 'Enter phone number');
      return;
    }
    if (TRANSFER_METHODS.includes(paymentMethod) && !proofFile) {
      toast.error(isRtl ? 'ارفع صورة إيصال التحويل' : 'Upload transfer receipt');
      return;
    }

    if (paymentMethod === 'online') setPayingOnline(true);
    else setPlacing(true);

    try {
      const res = await api.post('/orders', {
        tenant_slug:      slug,
        order_type:       orderType,
        table_token:      tableToken,
        customer_name:    name,
        customer_phone:   phone,
        delivery_address: address,
        notes,
        promo_code:       promoApplied ? promoCode : null,
        payment_method:   paymentMethod,
        items: cart.map(item => ({
          menu_item_id: item.id,
          quantity:     item.quantity,
          notes:        item.notes,
          addons:       item.addons.map((a: any) => a.id),
        })),
      });

      const orderId = res.data.order?.id;

      // رفع الصورة لو instapay أو vodafone
      if (TRANSFER_METHODS.includes(paymentMethod) && proofFile && orderId) {
        await uploadProof(orderId, proofFile);
      }

      clearCart();

      if (paymentMethod === 'online' && orderId) {
        const payRes = await api.post('/payment/initiate', { order_id: orderId });
        window.location.href = payRes.data.iframe_url;
      } else {
        router.push(`/${locale}/menu/${slug}/order/track/${orderId}`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'حدث خطأ' : 'Something went wrong'));
    } finally {
      setPlacing(false);
      setPayingOnline(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4" dir={isRtl ? 'rtl' : 'ltr'}>
        <p className="text-slate-400 text-lg">
          {isRtl ? 'السلة فارغة' : 'Your cart is empty'}
        </p>
        <button
          onClick={() => router.push(`/${locale}/menu/${slug}`)}
          className="text-orange-500 font-medium"
        >
          {isRtl ? 'العودة للمنيو' : 'Back to menu'}
        </button>
      </div>
    );
  }

  const pc = restaurant?.primary_color ?? '#f97316';

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-gray-50" style={{ fontFamily: isRtl ? 'Cairo, sans-serif' : 'Inter, sans-serif' }}>

      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-4 py-4 flex items-center gap-3 sticky top-0 z-10">
        <button onClick={() => router.back()} className="p-2 hover:bg-slate-100 rounded-xl">
          <ArrowLeft className="w-5 h-5 text-slate-600" style={{ transform: isRtl ? 'rotate(180deg)' : 'none' }} />
        </button>
        <h1 className="font-bold text-slate-800 text-lg">
          {isRtl ? 'إتمام الطلب' : 'Checkout'}
        </h1>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4 pb-32">

        {/* Order Type */}
        {!tableToken && (
          <div className="bg-white rounded-2xl border border-slate-100 p-4">
            <h2 className="font-bold text-slate-800 mb-3">
              {isRtl ? 'نوع الطلب' : 'Order Type'}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'delivery', label: isRtl ? 'توصيل' : 'Delivery', icon: '🛵' },
                { value: 'takeaway', label: isRtl ? 'تيك أوي' : 'Takeaway', icon: '🛍️' },
              ].map(type => (
                <button
                  key={type.value}
                  onClick={() => setOrderType(type.value as any)}
                  className="py-3 rounded-xl border-2 font-medium text-sm transition-all"
                  style={orderType === type.value
                    ? { borderColor: pc, backgroundColor: `${pc}10`, color: pc }
                    : { borderColor: '#e2e8f0', color: '#64748b' }
                  }
                >
                  {type.icon} {type.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Customer Info */}
        {orderType !== 'dine_in' && (
          <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3">
            <h2 className="font-bold text-slate-800">
              {isRtl ? 'بيانات العميل' : 'Customer Info'}
            </h2>
            <input
              value={phone}
              onChange={e => setPhone(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder={isRtl ? 'رقم الهاتف *' : 'Phone number *'}
              type="tel"
            />
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder={isRtl ? 'الاسم (اختياري)' : 'Name (optional)'}
            />
            {orderType === 'delivery' && (
              <textarea
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400 resize-none"
                placeholder={isRtl ? 'عنوان التوصيل' : 'Delivery address'}
                rows={2}
              />
            )}
          </div>
        )}

        {/* Cart Items */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <h2 className="font-bold text-slate-800 mb-3">
            {isRtl ? 'الطلب' : 'Your Order'}
          </h2>
          <div className="space-y-3">
            {cart.map(item => (
              <div key={item.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800 text-sm">
                    {getName(item.name)}
                  </p>
                  {item.addons.length > 0 && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      + {item.addons.map(a => getName(a.name)).join(', ')}
                    </p>
                  )}
                  <p className="text-sm font-bold mt-1" style={{ color: pc }}>
                    {((item.price + item.addons.reduce((s, a) => s + a.price, 0)) * item.quantity).toFixed(2)} {restaurant?.currency_symbol}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQty(item.id, -1)}
                    className="w-7 h-7 rounded-full border border-slate-200 flex items-center justify-center"
                  >
                    <Minus className="w-3 h-3 text-slate-500" />
                  </button>
                  <span className="font-bold text-sm w-5 text-center">{item.quantity}</span>
                  <button
                    onClick={() => updateQty(item.id, 1)}
                    className="w-7 h-7 rounded-full text-white flex items-center justify-center"
                    style={{ backgroundColor: pc }}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <h2 className="font-bold text-slate-800 mb-3">
            {isRtl ? 'ملاحظات للمطعم' : 'Notes for restaurant'}
          </h2>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400 resize-none"
            placeholder={isRtl ? 'ملاحظات إضافية...' : 'Additional notes...'}
            rows={2}
          />
        </div>

        {/* Promo Code */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <h2 className="font-bold text-slate-800 mb-3">
            {isRtl ? 'كود الخصم' : 'Promo Code'}
          </h2>
          <div className="flex gap-2">
            <input
              value={promoCode}
              onChange={e => setPromoCode(e.target.value.toUpperCase())}
              disabled={promoApplied}
              className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400 disabled:bg-slate-50"
              placeholder={isRtl ? 'أدخل الكود' : 'Enter code'}
            />
            <button
              onClick={applyPromo}
              disabled={promoApplied || promoLoading}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-60"
              style={{ backgroundColor: pc }}
            >
              {promoLoading ? <Loader className="w-4 h-4 animate-spin" /> : (isRtl ? 'تطبيق' : 'Apply')}
            </button>
          </div>
          {promoApplied && (
            <p className="text-green-600 text-xs mt-2">
              ✅ {isRtl ? `تم خصم ${discount.toFixed(2)} ${restaurant?.currency_symbol}` : `${discount.toFixed(2)} ${restaurant?.currency_symbol} discount applied`}
            </p>
          )}
        </div>

        {/* Payment Method */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4">
          <h2 className="font-bold text-slate-800 mb-3">{isRtl ? 'طريقة الدفع' : 'Payment Method'}</h2>
          <div className="space-y-2">

            <button onClick={() => setPaymentMethod('cash')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${
                paymentMethod === 'cash' ? 'border-orange-400 bg-orange-50' : 'border-slate-200'
              }`}>
              <span className="text-xl">💵</span>
              <span className="font-medium text-slate-800 text-sm">{isRtl ? 'كاش عند الاستلام' : 'Cash on delivery'}</span>
            </button>

            {restaurant?.paymob_enabled && (
              <button onClick={() => setPaymentMethod('online')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${
                  paymentMethod === 'online' ? 'border-orange-400 bg-orange-50' : 'border-slate-200'
                }`}>
                <span className="text-xl">💳</span>
                <span className="font-medium text-slate-800 text-sm">{isRtl ? 'دفع أونلاين (Paymob)' : 'Online Payment (Paymob)'}</span>
              </button>
            )}

            {[
              { value: 'instapay'      as PaymentMethod, icon: '📱', labelAr: 'انستاباي',    labelEn: 'InstaPay' },
              { value: 'vodafone_cash' as PaymentMethod, icon: '📲', labelAr: 'فودافون كاش', labelEn: 'Vodafone Cash' },
            ].map(m => (
              <button key={m.value} onClick={() => { setPaymentMethod(m.value); setProofFile(null); setProofPreview(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${
                  paymentMethod === m.value ? 'border-orange-400 bg-orange-50' : 'border-slate-200'
                }`}>
                <span className="text-xl">{m.icon}</span>
                <span className="font-medium text-slate-800 text-sm">{isRtl ? m.labelAr : m.labelEn}</span>
              </button>
            ))}
          </div>

          {/* Transfer Details + Screenshot */}
          {TRANSFER_METHODS.includes(paymentMethod) && (
            <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">

              {/* Transfer Number */}
              {(() => {
                const num = paymentMethod === 'instapay'
                  ? restaurant?.instapay_number
                  : restaurant?.vodafone_cash_number;
                return num ? (
                  <div className="flex items-center gap-2 bg-white rounded-xl px-4 py-3 border border-amber-200">
                    <div className="flex-1">
                      <p className="text-xs text-slate-400">{isRtl ? 'حول على الرقم' : 'Transfer to'}</p>
                      <p className="font-mono font-bold text-slate-800 text-xl">{num}</p>
                    </div>
                    <button onClick={() => copyNumber(num)} className="p-2 hover:bg-slate-100 rounded-lg">
                      {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-slate-400" />}
                    </button>
                  </div>
                ) : null;
              })()}

              {/* Amount */}
              <div className="bg-white rounded-xl px-4 py-3 border border-amber-200 flex justify-between items-center">
                <p className="text-xs text-slate-400">{isRtl ? 'المبلغ المطلوب' : 'Amount to transfer'}</p>
                <p className="font-bold text-orange-500 text-lg">{total.toFixed(2)} {restaurant?.currency_symbol}</p>
              </div>

              {/* Screenshot Upload */}
              <div>
                <p className="text-xs text-amber-700 font-medium mb-2">
                  {isRtl ? 'ارفع صورة إيصال التحويل *' : 'Upload transfer receipt screenshot *'}
                </p>
                {!proofPreview ? (
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-amber-300 rounded-xl p-5 cursor-pointer hover:bg-amber-100 transition-all">
                    <Upload className="w-6 h-6 text-amber-500" />
                    <span className="text-sm font-medium text-amber-700">
                      {isRtl ? 'اختر صورة أو التقط بالكاميرا' : 'Select or take a photo'}
                    </span>
                    <input type="file" accept="image/*" capture="environment" className="hidden"
                      onChange={e => { if (e.target.files?.[0]) handleProofSelect(e.target.files[0]); }} />
                  </label>
                ) : (
                  <div className="relative rounded-xl overflow-hidden border-2 border-amber-300">
                    <img src={proofPreview} alt="receipt" className="w-full max-h-48 object-contain bg-slate-100" />
                    <label className="absolute bottom-2 end-2 bg-white/90 text-slate-600 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer shadow">
                      ✏️ {isRtl ? 'تغيير' : 'Change'}
                      <input type="file" accept="image/*" capture="environment" className="hidden"
                        onChange={e => { if (e.target.files?.[0]) handleProofSelect(e.target.files[0]); }} />
                    </label>
                  </div>
                )}
              </div>

              <p className="text-xs text-amber-600">
                ⚠️ {isRtl ? 'الطلب هيفضل معلق لحد ما المطعم يأكد استلام التحويل' : 'Order stays pending until restaurant confirms'}
              </p>
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-2">
          <h2 className="font-bold text-slate-800 mb-3">
            {isRtl ? 'ملخص الطلب' : 'Order Summary'}
          </h2>
          <div className="flex justify-between text-sm text-slate-600">
            <span>{isRtl ? 'المجموع' : 'Subtotal'}</span>
            <span>{subtotal.toFixed(2)} {restaurant?.currency_symbol}</span>
          </div>
          {discountAmt > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>{isRtl ? 'خصم' : 'Discount'}</span>
              <span>- {discountAmt.toFixed(2)} {restaurant?.currency_symbol}</span>
            </div>
          )}
          {taxAmt > 0 && (
            <div className="flex justify-between text-sm text-slate-600">
              <span>{isRtl ? `ضريبة ${taxRate}%` : `Tax ${taxRate}%`}</span>
              <span>{taxAmt.toFixed(2)} {restaurant?.currency_symbol}</span>
            </div>
          )}
          {serviceFee > 0 && (
            <div className="flex justify-between text-sm text-slate-600">
              <span>{isRtl ? 'رسوم خدمة' : 'Service fee'}</span>
              <span>{serviceFee.toFixed(2)} {restaurant?.currency_symbol}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-slate-800 text-base border-t border-slate-100 pt-2 mt-2">
            <span>{isRtl ? 'الإجمالي' : 'Total'}</span>
            <span>{total.toFixed(2)} {restaurant?.currency_symbol}</span>
          </div>
        </div>

      </div>

      {/* Payment Button - Fixed Bottom */}
      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 p-4">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={placeOrder}
            disabled={placing || payingOnline || proofUploading}
            className="w-full text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-70 transition-all"
            style={{ backgroundColor: pc }}
          >
            {(placing || payingOnline || proofUploading)
              ? <><Loader className="w-4 h-4 animate-spin" /> {isRtl ? 'جاري الإرسال...' : 'Placing order...'}</>
              : <>
                  {paymentMethod === 'cash' ? '💵' : paymentMethod === 'online' ? '💳' : paymentMethod === 'instapay' ? '📱' : '📲'}
                  {' '}{isRtl
                    ? `تأكيد الطلب • ${total.toFixed(2)} ${restaurant?.currency_symbol}`
                    : `Place Order • ${total.toFixed(2)} ${restaurant?.currency_symbol}`
                  }
                </>
            }
          </button>
        </div>
      </div>

    </div>
  );
}