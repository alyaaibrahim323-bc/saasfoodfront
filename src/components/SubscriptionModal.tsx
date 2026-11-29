'use client';

import { useState } from 'react';
import { X, Loader } from 'lucide-react';
import toast from 'react-hot-toast';

interface Plan {
  id: number;
  name: string;
  slug: string;
  price_monthly: number;
  description: string;
}

interface Tenant {
  id: number;
  name: string;
  plan: { id: number; name: string; slug: string } | null;
  subscription_status: string;
  days_remaining: number;
}

interface Props {
  tenant: Tenant;
  plans: Plan[];
  onClose: () => void;
  onSuccess: () => void;
  locale: string;
  apiCall: (url: string, data: any) => Promise<any>;
}

export function SubscriptionModal({ tenant, plans, onClose, onSuccess, locale, apiCall }: Props) {
  const isRtl = locale === 'ar';
  const [tab, setTab]               = useState<'renew' | 'change'>('renew');
  const [selectedPlanId, setSelectedPlanId] = useState<number>(tenant.plan?.id ?? plans[0]?.id);
  const [months, setMonths]         = useState(1);
  const [note, setNote]             = useState('');
  const [saving, setSaving]         = useState(false);

  const statusColor: Record<string, string> = {
    active:    'bg-green-100 text-green-700',
    trial:     'bg-amber-100 text-amber-700',
    expired:   'bg-red-100 text-red-700',
    cancelled: 'bg-slate-100 text-slate-500',
  };

  const handleRenew = async () => {
    setSaving(true);
    try {
      await apiCall(`/sa/tenants/${tenant.id}/renew`, {
        plan_id: selectedPlanId,
        months,
        note: note || undefined,
      });
      toast.success(isRtl ? 'تم تجديد الاشتراك' : 'Subscription renewed');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'حدث خطأ' : 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePlan = async () => {
    setSaving(true);
    try {
      await apiCall(`/sa/tenants/${tenant.id}/change-plan`, { plan_id: selectedPlanId });
      toast.success(isRtl ? 'تم تغيير الباقة' : 'Plan changed');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'حدث خطأ' : 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const selectedPlan = plans.find(p => p.id === selectedPlanId);
  const totalAmount  = (selectedPlan?.price_monthly ?? 0) * months;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-800 text-lg">
            {isRtl ? 'إدارة الاشتراك' : 'Subscription Management'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Status */}
        <div className="bg-slate-50 rounded-xl p-4">
          <p className="font-semibold text-slate-800">{tenant.name}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColor[tenant.subscription_status] ?? ''}`}>
              {tenant.subscription_status}
            </span>
            <span className="text-xs text-slate-500">
              {tenant.plan?.name} — {tenant.days_remaining} {isRtl ? 'يوم متبقي' : 'days left'}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          {(['renew', 'change'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
                tab === t ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}>
              {t === 'renew'
                ? (isRtl ? 'تجديد' : 'Renew')
                : (isRtl ? 'تغيير الباقة' : 'Change Plan')
              }
            </button>
          ))}
        </div>

        {/* Renew Tab */}
        {tab === 'renew' && (
          <div className="space-y-3">
            <div>
              <label className="text-sm text-slate-600 mb-1 block">{isRtl ? 'الباقة' : 'Plan'}</label>
              <select value={selectedPlanId} onChange={e => setSelectedPlanId(+e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none">
                {plans.map(p => (
                  <option key={p.id} value={p.id}>{p.name} — {p.price_monthly} EGP/mo</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm text-slate-600 mb-1 block">{isRtl ? 'عدد الشهور' : 'Months'}</label>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 6, 12].map(m => (
                  <button key={m} onClick={() => setMonths(m)}
                    className={`py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                      months === m ? 'border-orange-400 bg-orange-50 text-orange-600' : 'border-slate-200 text-slate-600'
                    }`}>
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm text-slate-600 mb-1 block">
                {isRtl ? 'ملاحظة (اختياري)' : 'Note (optional)'}
              </label>
              <input value={note} onChange={e => setNote(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
                placeholder={isRtl ? 'مثال: تم الدفع كاش' : 'e.g. Paid in cash'} />
            </div>

            {/* Total */}
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 flex items-center justify-between">
              <span className="text-sm text-orange-700 font-medium">
                {isRtl ? 'الإجمالي' : 'Total'}
              </span>
              <span className="font-bold text-orange-700">
                {totalAmount.toLocaleString()} EGP
              </span>
            </div>

            <button onClick={handleRenew} disabled={saving}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2">
              {saving
                ? <><Loader className="w-4 h-4 animate-spin" /> {isRtl ? 'جاري الحفظ...' : 'Saving...'}</>
                : <>✅ {isRtl ? `تجديد ${months} شهر` : `Renew ${months} month(s)`}</>
              }
            </button>
          </div>
        )}

        {/* Change Plan Tab */}
        {tab === 'change' && (
          <div className="space-y-3">
            {plans.map(p => (
              <button key={p.id} onClick={() => setSelectedPlanId(p.id)}
                className={`w-full text-start p-4 rounded-xl border-2 transition-all ${
                  selectedPlanId === p.id ? 'border-orange-400 bg-orange-50' : 'border-slate-200 hover:border-slate-300'
                }`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{p.name}</span>
                  <span className="text-sm text-slate-500 font-medium">{p.price_monthly} EGP/mo</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{p.description}</p>
              </button>
            ))}

            <button onClick={handleChangePlan} disabled={saving || selectedPlanId === tenant.plan?.id}
              className="w-full bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2">
              {saving
                ? <><Loader className="w-4 h-4 animate-spin" /> {isRtl ? 'جاري الحفظ...' : 'Saving...'}</>
                : (isRtl ? 'تغيير الباقة' : 'Change Plan')
              }
            </button>
          </div>
        )}
      </div>
    </div>
  );
}