'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';

interface Settings {
  name: { ar: string; en: string };
  primary_color: string;
  secondary_color: string;
  currency: string;
  currency_symbol: string;
  tax_type: 'inclusive' | 'exclusive';
  tax_rate: number;
  service_fee_rate: number;
  service_fee_on_dine_in_only: boolean;
  default_language: string;
  contact_email: string;
  contact_phone: string;
}

export default function SettingsPage() {
  const locale = useLocale();
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [form, setForm] = useState<Settings>({
    name:                        { ar: '', en: '' },
    primary_color:               '#FF6B35',
    secondary_color:             '#2D3748',
    currency:                    'EGP',
    currency_symbol:             'ج.م',
    tax_type:                    'exclusive',
    tax_rate:                    14,
    service_fee_rate:            0,
    service_fee_on_dine_in_only: true,
    default_language:            'ar',
    contact_email:               '',
    contact_phone:               '',
  });

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    try {
      const res = await api.get('/restaurant/settings');
      if (res.data.settings) {
        setForm(res.data.settings);
      }
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      await api.put('/restaurant/settings', form);
      toast.success(locale === 'ar' ? 'تم الحفظ بنجاح' : 'Settings saved');
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const set = (key: keyof Settings, value: any) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">
          {locale === 'ar' ? 'إعدادات المطعم' : 'Restaurant Settings'}
        </h1>
        <button
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-70 text-white px-5 py-2 rounded-xl text-sm font-medium"
        >
          <Save className="w-4 h-4" />
          {saving
            ? (locale === 'ar' ? 'جاري الحفظ...' : 'Saving...')
            : (locale === 'ar' ? 'حفظ' : 'Save')
          }
        </button>
      </div>

      {/* Restaurant Name */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">
          {locale === 'ar' ? 'اسم المطعم' : 'Restaurant Name'}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-slate-600 mb-1 block">العربي</label>
            <input
              value={form.name?.ar ?? ''}
              onChange={e => set('name', { ...form.name, ar: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder="اسم المطعم"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">English</label>
            <input
              value={form.name?.en ?? ''}
              onChange={e => set('name', { ...form.name, en: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder="Restaurant name"
            />
          </div>
        </div>
      </div>

      {/* Branding */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">
          {locale === 'ar' ? 'الهوية البصرية' : 'Branding'}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'اللون الأساسي' : 'Primary Color'}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.primary_color}
                onChange={e => set('primary_color', e.target.value)}
                className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
              />
              <span className="text-sm text-slate-600">{form.primary_color}</span>
            </div>
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'اللون الثانوي' : 'Secondary Color'}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.secondary_color}
                onChange={e => set('secondary_color', e.target.value)}
                className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
              />
              <span className="text-sm text-slate-600">{form.secondary_color}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tax & Fees */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">
          {locale === 'ar' ? 'الضرائب والرسوم' : 'Taxes & Fees'}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'نوع الضريبة' : 'Tax Type'}
            </label>
            <select
              value={form.tax_type}
              onChange={e => set('tax_type', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
            >
              <option value="exclusive">{locale === 'ar' ? 'مضافة' : 'Exclusive'}</option>
              <option value="inclusive">{locale === 'ar' ? 'شاملة' : 'Inclusive'}</option>
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'نسبة الضريبة %' : 'Tax Rate %'}
            </label>
            <input
              type="number"
              value={form.tax_rate}
              onChange={e => set('tax_rate', parseFloat(e.target.value))}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              min={0} max={100}
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'رسوم الخدمة %' : 'Service Fee %'}
            </label>
            <input
              type="number"
              value={form.service_fee_rate}
              onChange={e => set('service_fee_rate', parseFloat(e.target.value))}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              min={0} max={100}
            />
          </div>
          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              id="dineInOnly"
              checked={form.service_fee_on_dine_in_only}
              onChange={e => set('service_fee_on_dine_in_only', e.target.checked)}
              className="w-4 h-4 accent-orange-500"
            />
            <label htmlFor="dineInOnly" className="text-sm text-slate-600">
              {locale === 'ar' ? 'على الصالة فقط' : 'Dine-in only'}
            </label>
          </div>
        </div>
      </div>

      {/* Currency */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">
          {locale === 'ar' ? 'العملة واللغة' : 'Currency & Language'}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'العملة' : 'Currency'}
            </label>
            <input
              value={form.currency}
              onChange={e => set('currency', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder="EGP"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'رمز العملة' : 'Currency Symbol'}
            </label>
            <input
              value={form.currency_symbol}
              onChange={e => set('currency_symbol', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder="ج.م"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'اللغة الافتراضية' : 'Default Language'}
            </label>
            <select
              value={form.default_language}
              onChange={e => set('default_language', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
      </div>

      {/* Contact */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">
          {locale === 'ar' ? 'معلومات التواصل' : 'Contact Info'}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
            </label>
            <input
              type="email"
              value={form.contact_email}
              onChange={e => set('contact_email', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder="info@restaurant.com"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              {locale === 'ar' ? 'رقم الهاتف' : 'Phone'}
            </label>
            <input
              value={form.contact_phone}
              onChange={e => set('contact_phone', e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
              placeholder="01000000000"
            />
          </div>
        </div>
      </div>

    </div>
  );
}