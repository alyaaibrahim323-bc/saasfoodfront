'use client';

import { useEffect, useState, useRef } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Save, Upload, Phone, Mail } from 'lucide-react';
import toast from 'react-hot-toast';

interface Settings {
  name: { ar: string; en: string };
  logo: string | null;
  cover_image: string | null;
  primary_color: string;
  secondary_color: string;
  currency: string;
  currency_symbol: string;
  tax_type: 'inclusive' | 'exclusive';
  tax_rate: number;
  service_fee_rate: number;
  service_fee_on_dine_in_only: boolean;
  default_language: string;
  timezone: string;
  contact_email: string;
  contact_phone: string;
  social_links: {
    instagram?: string;
    facebook?: string;
    location?: string;
    whatsapp?: string;
    website?: string;
  };
}

function ImageUpload({
  value,
  onChange,
  label,
  aspect = 'square',
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  label: string;
  aspect?: 'square' | 'wide';
}) {
  const locale = useLocale();
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', aspect === 'wide' ? 'cover_image' : 'logo');
      const res = await api.post('/restaurant/settings/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onChange(res.data.url);
      toast.success(locale === 'ar' ? 'تم الرفع بنجاح' : 'Uploaded successfully');
    } catch {
      toast.error(locale === 'ar' ? 'فشل الرفع' : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm text-slate-600 block">{label}</label>
      <div className="flex items-center gap-4">
        <div className={`flex-shrink-0 border-2 border-dashed border-slate-200 rounded-xl overflow-hidden flex items-center justify-center bg-slate-50 ${aspect === 'wide' ? 'w-32 h-20' : 'w-16 h-16'}`}>
          {value
            ? <img src={value} alt="" className="w-full h-full object-cover" />
            : <Upload className="w-5 h-5 text-slate-300" />
          }
        </div>
        <div className="flex-1 space-y-2">
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 px-4 py-2 rounded-xl text-sm font-medium w-full justify-center"
          >
            <Upload className="w-4 h-4" />
            {uploading
              ? (locale === 'ar' ? 'جاري الرفع...' : 'Uploading...')
              : (locale === 'ar' ? 'رفع صورة' : 'Upload Image')
            }
          </button>
          <input
            type="url"
            value={value ?? ''}
            onChange={e => onChange(e.target.value || null)}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-orange-400"
            placeholder="https://..."
          />
          {value && (
            <button onClick={() => onChange(null)} className="text-xs text-red-400 hover:text-red-600">
              {locale === 'ar' ? 'إزالة الصورة' : 'Remove image'}
            </button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}

export default function SettingsPage() {
  const locale = useLocale();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [form, setForm] = useState<Settings>({
    name:                        { ar: '', en: '' },
    logo:                        null,
    cover_image:                 null,
    primary_color:               '#FF6B35',
    secondary_color:             '#2D3748',
    currency:                    'EGP',
    currency_symbol:             'ج.م',
    tax_type:                    'exclusive',
    tax_rate:                    14,
    service_fee_rate:            0,
    service_fee_on_dine_in_only: true,
    default_language:            'ar',
    timezone:                    'Africa/Cairo',
    contact_email:               '',
    contact_phone:               '',
    social_links: {
      instagram: '',
      facebook:  '',
      location:  '',
      whatsapp:  '',
      website:   '',
    },
  });

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    try {
      const res = await api.get('/restaurant/settings');
      if (res.data.settings) {
        const s = res.data.settings;
        setForm(prev => ({
          ...prev,
          ...s,
          contact_email: s.contact_email ?? '',
          contact_phone: s.contact_phone ?? '',
          social_links: {
            instagram: '',
            facebook:  '',
            location:  '',
            whatsapp:  '',
            website:   '',
            ...(typeof s.social_links === 'string'
              ? JSON.parse(s.social_links)
              : s.social_links ?? {}),
          },
        }));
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

  const set = (key: keyof Settings, value: any) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const setSocial = (key: string, value: string) =>
    setForm(prev => ({
      ...prev,
      social_links: { ...prev.social_links, [key]: value },
    }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const inputClass = "w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400";
  const labelClass = "text-sm text-slate-600 mb-1 block";

  return (
    <div className="space-y-6 max-w-2xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">
          {locale === 'ar' ? 'إعدادات المطعم' : 'Restaurant Settings'}
        </h1>
        <button onClick={saveSettings} disabled={saving}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-70 text-white px-5 py-2 rounded-xl text-sm font-medium">
          <Save className="w-4 h-4" />
          {saving ? (locale === 'ar' ? 'جاري الحفظ...' : 'Saving...') : (locale === 'ar' ? 'حفظ' : 'Save')}
        </button>
      </div>

      {/* Restaurant Name */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">{locale === 'ar' ? 'اسم المطعم' : 'Restaurant Name'}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>العربي</label>
            <input value={form.name?.ar ?? ''} onChange={e => set('name', { ...form.name, ar: e.target.value })} className={inputClass} placeholder="اسم المطعم" />
          </div>
          <div>
            <label className={labelClass}>English</label>
            <input value={form.name?.en ?? ''} onChange={e => set('name', { ...form.name, en: e.target.value })} className={inputClass} placeholder="Restaurant name" />
          </div>
        </div>
      </div>

      {/* Branding */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">
        <h2 className="font-bold text-slate-800">{locale === 'ar' ? 'الهوية البصرية' : 'Branding'}</h2>

        <ImageUpload
          value={form.logo}
          onChange={v => set('logo', v)}
          label={locale === 'ar' ? 'الشعار (Logo)' : 'Logo'}
          aspect="square"
        />

        <ImageUpload
          value={form.cover_image}
          onChange={v => set('cover_image', v)}
          label={locale === 'ar' ? 'صورة الغلاف (Cover)' : 'Cover Image'}
          aspect="wide"
        />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'اللون الأساسي' : 'Primary Color'}</label>
            <div className="flex items-center gap-3">
              <input type="color" value={form.primary_color} onChange={e => set('primary_color', e.target.value)} className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer" />
              <span className="text-sm text-slate-600 font-mono">{form.primary_color}</span>
            </div>
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'اللون الثانوي' : 'Secondary Color'}</label>
            <div className="flex items-center gap-3">
              <input type="color" value={form.secondary_color} onChange={e => set('secondary_color', e.target.value)} className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer" />
              <span className="text-sm text-slate-600 font-mono">{form.secondary_color}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl overflow-hidden border border-slate-200">
          <div className="h-12 flex items-center px-4" style={{ backgroundColor: form.primary_color }}>
            <span className="text-white text-sm font-bold">{form.name?.ar || 'اسم المطعم'}</span>
          </div>
          <div className="h-8 flex items-center px-4" style={{ backgroundColor: form.secondary_color }}>
            <span className="text-white text-xs">{locale === 'ar' ? 'معاينة الألوان' : 'Color Preview'}</span>
          </div>
        </div>
      </div>

      {/* Contact */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">{locale === 'ar' ? 'معلومات التواصل' : 'Contact Info'}</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
            <div className="relative">
              <Mail className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate-400" />
              <input type="email" value={form.contact_email ?? ''} onChange={e => set('contact_email', e.target.value)} className={`${inputClass} ps-9`} placeholder="info@restaurant.com" />
            </div>
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'رقم الهاتف' : 'Phone'}</label>
            <div className="relative">
              <Phone className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate-400" />
              <input value={form.contact_phone ?? ''} onChange={e => set('contact_phone', e.target.value)} className={`${inputClass} ps-9`} placeholder="01000000000" />
            </div>
          </div>
        </div>
      </div>

      {/* Social Links */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">{locale === 'ar' ? 'روابط التواصل الاجتماعي' : 'Social Media Links'}</h2>
        <div className="space-y-3">
          {[
            { key: 'instagram', label: 'Instagram',    icon: '📷', placeholder: 'https://instagram.com/yourpage' },
            { key: 'facebook',  label: 'Facebook',     icon: '📘', placeholder: 'https://facebook.com/yourpage' },
            { key: 'whatsapp',  label: 'WhatsApp',     icon: '💬', placeholder: 'https://wa.me/201000000000' },
            { key: 'location',  label: locale === 'ar' ? 'الموقع على الخريطة' : 'Google Maps', icon: '📍', placeholder: 'https://maps.google.com/...' },
            { key: 'website',   label: locale === 'ar' ? 'الموقع الإلكتروني' : 'Website', icon: '🌐', placeholder: 'https://yourrestaurant.com' },
          ].map(item => (
            <div key={item.key}>
              <label className={labelClass}>{item.icon} {item.label}</label>
              <input type="url" value={(form.social_links as any)[item.key] ?? ''} onChange={e => setSocial(item.key, e.target.value)} className={inputClass} placeholder={item.placeholder} />
            </div>
          ))}
        </div>
      </div>

      {/* Tax & Fees */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">{locale === 'ar' ? 'الضرائب والرسوم' : 'Taxes & Fees'}</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'نوع الضريبة' : 'Tax Type'}</label>
            <select value={form.tax_type} onChange={e => set('tax_type', e.target.value)} className={inputClass}>
              <option value="exclusive">{locale === 'ar' ? 'مضافة' : 'Exclusive'}</option>
              <option value="inclusive">{locale === 'ar' ? 'شاملة' : 'Inclusive'}</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'نسبة الضريبة %' : 'Tax Rate %'}</label>
            <input type="number" value={form.tax_rate} onChange={e => set('tax_rate', parseFloat(e.target.value) || 0)} className={inputClass} min={0} max={100} />
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'رسوم الخدمة %' : 'Service Fee %'}</label>
            <input type="number" value={form.service_fee_rate} onChange={e => set('service_fee_rate', parseFloat(e.target.value) || 0)} className={inputClass} min={0} max={100} />
          </div>
          <div className="flex items-center gap-3 pt-6">
            <input type="checkbox" id="dineInOnly" checked={form.service_fee_on_dine_in_only} onChange={e => set('service_fee_on_dine_in_only', e.target.checked)} className="w-4 h-4 accent-orange-500" />
            <label htmlFor="dineInOnly" className="text-sm text-slate-600">{locale === 'ar' ? 'على الصالة فقط' : 'Dine-in only'}</label>
          </div>
        </div>
      </div>

      {/* Currency & Language */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
        <h2 className="font-bold text-slate-800">{locale === 'ar' ? 'العملة واللغة' : 'Currency & Language'}</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'العملة' : 'Currency'}</label>
            <input value={form.currency} onChange={e => set('currency', e.target.value)} className={inputClass} placeholder="EGP" />
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'رمز العملة' : 'Currency Symbol'}</label>
            <input value={form.currency_symbol} onChange={e => set('currency_symbol', e.target.value)} className={inputClass} placeholder="ج.م" />
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'اللغة الافتراضية' : 'Default Language'}</label>
            <select value={form.default_language} onChange={e => set('default_language', e.target.value)} className={inputClass}>
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{locale === 'ar' ? 'المنطقة الزمنية' : 'Timezone'}</label>
            <select value={form.timezone} onChange={e => set('timezone', e.target.value)} className={inputClass}>
              <option value="Africa/Cairo">Cairo (GMT+3)</option>
              <option value="Asia/Riyadh">Riyadh (GMT+3)</option>
              <option value="Asia/Dubai">Dubai (GMT+4)</option>
              <option value="Europe/London">London (GMT+0)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Save Bottom */}
      <div className="flex justify-end pb-6">
        <button onClick={saveSettings} disabled={saving}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-70 text-white px-8 py-3 rounded-xl font-medium">
          <Save className="w-4 h-4" />
          {saving ? (locale === 'ar' ? 'جاري الحفظ...' : 'Saving...') : (locale === 'ar' ? 'حفظ الإعدادات' : 'Save Settings')}
        </button>
      </div>

    </div>
  );
}