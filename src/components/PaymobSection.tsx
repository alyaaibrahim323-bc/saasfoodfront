'use client';

/*
 * PaymobSection component
 * أضفه في settings page:
 * import PaymobSection from '@/components/PaymobSection';
 * <PaymobSection locale={locale} />
 */

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Loader } from 'lucide-react';

interface Props {
  locale: string;
}

export default function PaymobSection({ locale }: Props) {
  const isRtl = locale === 'ar';

  const [enabled, setEnabled]   = useState(false);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    api_key:        '',
    integration_id: '',
    iframe_id:      '',
    hmac_secret:    '',
  });

  useEffect(() => {
    api.get('/restaurant/settings/paymob')
      .then(res => {
        setEnabled(res.data.enabled);
        setShowForm(!res.data.enabled);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!form.api_key || !form.integration_id || !form.iframe_id || !form.hmac_secret) {
      toast.error(isRtl ? 'كل الحقول مطلوبة' : 'All fields required');
      return;
    }
    setSaving(true);
    try {
      await api.post('/restaurant/settings/paymob', form);
      setEnabled(true);
      setShowForm(false);
      setForm({ api_key: '', integration_id: '', iframe_id: '', hmac_secret: '' });
      toast.success(isRtl ? 'تم الحفظ' : 'Saved successfully');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'حدث خطأ' : 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDisable = async () => {
    try {
      await api.delete('/restaurant/settings/paymob');
      setEnabled(false);
      setShowForm(true);
      toast.success(isRtl ? 'تم التعطيل' : 'Disabled');
    } catch {
      toast.error(isRtl ? 'حدث خطأ' : 'Error');
    }
  };

  if (loading) return null;

  const inputCls = "w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400";
  const labelCls = "text-sm text-slate-600 mb-1 block";

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">

      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-slate-800">
            {isRtl ? 'الدفع الأونلاين (Paymob)' : 'Online Payment (Paymob)'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {isRtl ? 'اربط حساب Paymob لقبول الدفع أونلاين' : 'Connect Paymob to accept online payments'}
          </p>
        </div>
        <span className={`text-xs px-3 py-1 rounded-full font-medium ${
          enabled ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {enabled ? (isRtl ? 'مفعّل' : 'Active') : (isRtl ? 'غير مفعّل' : 'Inactive')}
        </span>
      </div>

      {/* Guide */}
      <div className="bg-blue-50 rounded-xl p-4 text-xs text-blue-700 space-y-1">
        <p className="font-semibold">{isRtl ? 'كيف أحصل على البيانات؟' : 'Where to find credentials?'}</p>
        {isRtl ? (
          <>
            <p>١. ادخل على حساب Paymob المطعم</p>
            <p>٢. Developers → API Keys → انسخ الـ API Key</p>
            <p>٣. Integrations → انسخ الـ Integration ID</p>
            <p>٤. iFrames → انسخ الـ iFrame ID</p>
            <p>٥. Developers → Webhooks → انسخ الـ HMAC Secret</p>
          </>
        ) : (
          <>
            <p>1. Login to restaurant&apos;s Paymob account</p>
            <p>2. Developers → API Keys → copy API Key</p>
            <p>3. Integrations → copy Integration ID</p>
            <p>4. iFrames → copy iFrame ID</p>
            <p>5. Developers → Webhooks → copy HMAC Secret</p>
          </>
        )}
      </div>

      {/* Webhook URL */}
      <div className="bg-slate-50 rounded-xl p-3">
        <p className="text-xs text-slate-500 font-medium mb-1">
          {isRtl ? 'Webhook URL — أضفه في Paymob' : 'Webhook URL — add in Paymob settings'}
        </p>
        <code className="text-xs text-slate-700 break-all">
          {process.env.NEXT_PUBLIC_API_URL}/api/webhooks/paymob
        </code>
      </div>

      {/* Active State */}
      {enabled && !showForm && (
        <div className="flex gap-3">
          <div className="flex-1 bg-green-50 border border-green-200 rounded-xl px-4 py-3 flex items-center gap-2">
            <span className="text-green-500">✅</span>
            <p className="text-sm text-green-700 font-medium">
              {isRtl ? 'Paymob متصل وجاهز' : 'Paymob connected and ready'}
            </p>
          </div>
          <button onClick={handleDisable}
            className="px-4 py-3 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 text-sm">
            {isRtl ? 'تعطيل' : 'Disable'}
          </button>
        </div>
      )}

      {/* Form */}
      {(!enabled || showForm) && (
        <div className="space-y-3">
          <div>
            <label className={labelCls}>API Key *</label>
            <input type="password" value={form.api_key} dir="ltr"
              onChange={e => setForm(p => ({ ...p, api_key: e.target.value }))}
              className={inputCls} placeholder="ZXlKaGJHY2lPaUpJ..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Integration ID *</label>
              <input value={form.integration_id} dir="ltr"
                onChange={e => setForm(p => ({ ...p, integration_id: e.target.value }))}
                className={inputCls} placeholder="123456" />
            </div>
            <div>
              <label className={labelCls}>iFrame ID *</label>
              <input value={form.iframe_id} dir="ltr"
                onChange={e => setForm(p => ({ ...p, iframe_id: e.target.value }))}
                className={inputCls} placeholder="78910" />
            </div>
          </div>
          <div>
            <label className={labelCls}>HMAC Secret *</label>
            <input type="password" value={form.hmac_secret} dir="ltr"
              onChange={e => setForm(p => ({ ...p, hmac_secret: e.target.value }))}
              className={inputCls} placeholder="abc123def..." />
          </div>
          <button onClick={handleSave} disabled={saving}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2">
            {saving
              ? <><Loader className="w-4 h-4 animate-spin" /> {isRtl ? 'جاري الحفظ...' : 'Saving...'}</>
              : (isRtl ? 'حفظ وتفعيل' : 'Save & Activate')
            }
          </button>
        </div>
      )}
    </div>
  );
}