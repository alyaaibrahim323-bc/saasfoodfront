'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Plus, Tag, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import toast from 'react-hot-toast';

interface PromoCode {
  id: number;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
}

export default function PromotionsPage() {
  const locale = useLocale();
  const [promos, setPromos]       = useState<PromoCode[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    code: '',
    discount_type: 'percentage',
    discount_value: '',
    min_order_amount: '',
    max_uses: '',
    expires_at: '',
  });

  useEffect(() => { loadPromos(); }, []);

  const loadPromos = async () => {
    try {
      const res = await api.get('/restaurant/promotions');
      setPromos(res.data.promos ?? []);
    } catch {
      toast.error('Failed to load');
    } finally {
      setLoading(false);
    }
  };

  const createPromo = async () => {
    try {
      await api.post('/restaurant/promotions', {
        code:             form.code,
        discount_type:    form.discount_type,
        discount_value:   parseFloat(form.discount_value),
        min_order_amount: form.min_order_amount ? parseFloat(form.min_order_amount) : 0,
        max_uses:         form.max_uses ? parseInt(form.max_uses) : null,
        expires_at:       form.expires_at || null,
      });
      toast.success(locale === 'ar' ? 'تم إنشاء الكود' : 'Promo created');
      setShowModal(false);
      setForm({ code: '', discount_type: 'percentage', discount_value: '', min_order_amount: '', max_uses: '', expires_at: '' });
      loadPromos();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    }
  };

  const toggleStatus = async (id: number) => {
    try {
      await api.patch(`/restaurant/promotions/${id}/toggle-status`);
      loadPromos();
    } catch {
      toast.error('Failed');
    }
  };

  const deletePromo = async (id: number) => {
    if (!confirm(locale === 'ar' ? 'هل أنت متأكد؟' : 'Are you sure?')) return;
    try {
      await api.delete(`/restaurant/promotions/${id}`);
      toast.success(locale === 'ar' ? 'تم الحذف' : 'Deleted');
      loadPromos();
    } catch {
      toast.error('Failed');
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">
          {locale === 'ar' ? 'العروض والكوبونات' : 'Promotions & Coupons'}
        </h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          {locale === 'ar' ? 'كود جديد' : 'New Code'}
        </button>
      </div>

      {/* Promos */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
        </div>
      ) : promos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
          <Tag className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <p className="text-slate-400">
            {locale === 'ar' ? 'لا توجد أكواد خصم' : 'No promo codes yet'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {promos.map(promo => (
            <div key={promo.id} className={`bg-white rounded-2xl border shadow-sm p-5 space-y-4 ${
              promo.is_active ? 'border-slate-100' : 'border-slate-100 opacity-60'
            }`}>

              {/* Code */}
              <div className="flex items-center justify-between">
                <div className="bg-orange-50 px-4 py-2 rounded-xl">
                  <p className="font-bold text-orange-600 text-lg tracking-widest">{promo.code}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleStatus(promo.id)}>
                    {promo.is_active
                      ? <ToggleRight className="w-6 h-6 text-green-500" />
                      : <ToggleLeft className="w-6 h-6 text-slate-400" />
                    }
                  </button>
                  <button onClick={() => deletePromo(promo.id)}>
                    <Trash2 className="w-4 h-4 text-red-400 hover:text-red-600" />
                  </button>
                </div>
              </div>

              {/* Discount */}
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-slate-800">
                  {promo.discount_value}
                  {promo.discount_type === 'percentage' ? '%' : ` ${locale === 'ar' ? 'ج.م' : 'EGP'}`}
                </span>
                <span className="text-sm text-slate-500">
                  {locale === 'ar' ? 'خصم' : 'off'}
                </span>
              </div>

              {/* Details */}
              <div className="space-y-1.5 text-xs text-slate-500">
                {promo.min_order_amount > 0 && (
                  <p>
                    {locale === 'ar' ? 'الحد الأدنى:' : 'Min order:'}
                    {' '}{promo.min_order_amount} {locale === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                )}
                {promo.max_uses && (
                  <p>
                    {locale === 'ar' ? 'الاستخدام:' : 'Usage:'}
                    {' '}{promo.used_count} / {promo.max_uses}
                  </p>
                )}
                {promo.expires_at && (
                  <p>
                    {locale === 'ar' ? 'ينتهي:' : 'Expires:'}
                    {' '}{new Date(promo.expires_at).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                  </p>
                )}
              </div>

              {/* Usage Bar */}
              {promo.max_uses && (
                <div className="bg-slate-100 rounded-full h-1.5">
                  <div
                    className="bg-orange-400 h-1.5 rounded-full"
                    style={{ width: `${Math.min((promo.used_count / promo.max_uses) * 100, 100)}%` }}
                  />
                </div>
              )}

            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">
              {locale === 'ar' ? 'كود خصم جديد' : 'New Promo Code'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'الكود' : 'Code'}
                </label>
                <input
                  value={form.code}
                  onChange={e => setForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400 uppercase"
                  placeholder="SUMMER20"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">
                    {locale === 'ar' ? 'نوع الخصم' : 'Discount Type'}
                  </label>
                  <select
                    value={form.discount_type}
                    onChange={e => setForm(p => ({ ...p, discount_type: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
                  >
                    <option value="percentage">{locale === 'ar' ? 'نسبة %' : 'Percentage %'}</option>
                    <option value="fixed">{locale === 'ar' ? 'قيمة ثابتة' : 'Fixed Amount'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">
                    {locale === 'ar' ? 'قيمة الخصم' : 'Discount Value'}
                  </label>
                  <input
                    type="number"
                    value={form.discount_value}
                    onChange={e => setForm(p => ({ ...p, discount_value: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                    placeholder="20"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">
                    {locale === 'ar' ? 'الحد الأدنى' : 'Min Order'}
                  </label>
                  <input
                    type="number"
                    value={form.min_order_amount}
                    onChange={e => setForm(p => ({ ...p, min_order_amount: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">
                    {locale === 'ar' ? 'الحد الأقصى للاستخدام' : 'Max Uses'}
                  </label>
                  <input
                    type="number"
                    value={form.max_uses}
                    onChange={e => setForm(p => ({ ...p, max_uses: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                    placeholder={locale === 'ar' ? 'غير محدود' : 'Unlimited'}
                  />
                </div>
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date'}
                </label>
                <input
                  type="date"
                  value={form.expires_at}
                  onChange={e => setForm(p => ({ ...p, expires_at: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                onClick={createPromo}
                className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                {locale === 'ar' ? 'إنشاء' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}