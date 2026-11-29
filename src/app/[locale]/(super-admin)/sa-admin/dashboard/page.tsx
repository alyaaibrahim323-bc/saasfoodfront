'use client';

import { useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { saApi } from '@/lib/api';
import { Copy, LogIn, LogOut, Pencil, Plus, Shield, ToggleLeft, ToggleRight, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';

/* ───────────────────────── Config ───────────────────────── */

// لازم تطابق المفاتيح الموجودة في app/Services/PlanFeatureService.php
const PLAN_SLUGS = ['starter', 'professional', 'enterprise'];

// المفاتيح اللي لوحة المطعم بتقرأ منها التوكن والمطعم — راجعيها مع صفحة login بتاعة المطعم
const RESTAURANT_TOKEN_KEY = 'token';
const RESTAURANT_TENANT_KEY = 'tenant_slug';

/* ───────────────────────── Types (مطابقة للـ Backend) ───────────────────────── */

type LocalizedName = { ar?: string; en?: string } | string;
type FeatureMap = Record<string, boolean | number | string>;

interface Stats {
  total_tenants: number; active_tenants: number; on_trial: number;
  erp_enabled: number; total_plans: number; total_orders: number;
}
interface PlanRef { id: number; name: LocalizedName; slug: string }
interface Tenant {
  id: number; name: string; slug: string;
  email?: string | null; phone?: string | null;
  is_active: boolean; erp_enabled: boolean;
  plan: PlanRef | null;
  subscription_status: string;
  subscription_ends_at: string | null;
  days_remaining: number; is_on_trial: boolean; created_at: string;
}
interface Plan {
  id: number; name: LocalizedName; slug: string;
  price_monthly: number | string; price_yearly: number | string; currency: string;
  trial_days: number; description?: string | null; is_active: boolean;
  tenants_count: number; features: FeatureMap;
}
interface PromoCode {
  id: number; code: string; discount_type: string; discount_value: number;
  used_count?: number | null; max_uses: number | null; expires_at: string | null; is_active: boolean;
}
interface SubscriptionLog {
  id: number; action: string; months: number | null;
  amount: number | string | null; note: string | null; created_at: string;
}
interface TenantDetailsData {
  tenant: Tenant; features: FeatureMap;
  owner: { name: string; email: string } | null; logs: SubscriptionLog[];
}
interface Credentials { email: string; password: string; login_url: string }

type Tab = 'dashboard' | 'tenants' | 'plans' | 'promos';
type Payload = Record<string, unknown>;
type ModalState =
  | null
  | { type: 'promo' }
  | { type: 'plan'; plan: Plan | null }
  | { type: 'tenant' }
  | { type: 'renew'; tenant: Tenant }
  | { type: 'changePlan'; tenant: Tenant }
  | { type: 'details'; tenant: Tenant }
  | { type: 'credentials'; data: Credentials };

/* ───────────────────────── Helpers ───────────────────────── */

const inputCls =
  'w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-slate-400 [color-scheme:dark]';
const btnPrimary =
  'flex-1 bg-slate-600 hover:bg-slate-500 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-medium';
const btnGhost = 'flex-1 border border-slate-600 text-slate-400 hover:bg-slate-700 py-2.5 rounded-xl text-sm';
const smallBtn =
  'text-xs px-2 py-1 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-700 disabled:opacity-40';

const STATUS_STYLES: Record<string, string> = {
  trial: 'bg-yellow-500/20 text-yellow-400',
  active: 'bg-green-500/20 text-green-400',
  expired: 'bg-red-500/20 text-red-400',
  cancelled: 'bg-slate-600 text-slate-300',
};

const pill = (on: boolean) =>
  `text-xs px-2 py-1 rounded-full ${on ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`;

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('sa_token') ?? ''}` });

const nameOf = (n?: LocalizedName | null, locale = 'en'): string => {
  if (!n) return '-';
  if (typeof n === 'string') return n;
  return (locale === 'ar' ? n.ar ?? n.en : n.en ?? n.ar) ?? '-';
};

const num = (v: unknown) => Number(v ?? 0);
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : '—');
const limitLabel = (v: unknown) => (v === -1 ? '∞' : String(v ?? '—'));
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// بيعرض أول رسالة خطأ validation لو موجودة، وإلا رسالة السيرفر
function apiError(err: any, fallback = 'Something went wrong'): string {
  const data = err?.response?.data;
  const firstValidation = data?.errors ? (Object.values(data.errors)[0] as string[] | undefined)?.[0] : null;
  return firstValidation ?? data?.message ?? fallback;
}

// الـ API ممكن يرجّع array مباشرة أو جوه مفتاح (tenants / plans / data)
function pickArray<T>(data: any, key: string): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

/* ───────────────────────── Small UI pieces ───────────────────────── */

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label className="text-sm text-slate-400 mb-1 block">{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

function Actions({ onCancel, onSubmit, busy, label }: { onCancel: () => void; onSubmit: () => void; busy: boolean; label: string }) {
  return (
    <div className="flex gap-2 mt-5">
      <button onClick={onCancel} className={btnGhost}>Cancel</button>
      <button onClick={onSubmit} disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : label}</button>
    </div>
  );
}

/* ───────────────────────── Modals ───────────────────────── */

function PromoModal({ busy, onSubmit, onClose }: { busy: boolean; onSubmit: (p: Payload) => void; onClose: () => void }) {
  const [f, setF] = useState({ code: '', type: 'percentage', value: '', maxUses: '', expires: '' });
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF(p => ({ ...p, [k]: e.target.value }));

  const submit = () => {
    const value = parseFloat(f.value);
    if (!f.code.trim()) return toast.error('Code is required');
    if (!(value > 0)) return toast.error('Discount value must be greater than 0');
    if (f.type === 'percentage' && value > 100) return toast.error('Percentage cannot exceed 100');
    onSubmit({
      code: f.code.trim().toUpperCase(),
      discount_type: f.type,
      discount_value: value,
      max_uses: f.maxUses ? parseInt(f.maxUses, 10) : null,
      expires_at: f.expires || null,
    });
  };

  return (
    <Modal title="New Platform Promo Code" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Code">
          <input value={f.code} onChange={set('code')} className={`${inputCls} uppercase`} placeholder="SAVE50" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <select value={f.type} onChange={set('type')} className={inputCls}>
              <option value="percentage">Percentage %</option>
              <option value="fixed">Fixed Amount</option>
            </select>
          </Field>
          <Field label="Value">
            <input type="number" value={f.value} onChange={set('value')} className={inputCls} placeholder="20" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Max Uses">
            <input type="number" value={f.maxUses} onChange={set('maxUses')} className={inputCls} placeholder="Unlimited" />
          </Field>
          <Field label="Expires">
            <input type="date" value={f.expires} onChange={set('expires')} className={inputCls} />
          </Field>
        </div>
      </div>
      <Actions onCancel={onClose} onSubmit={submit} busy={busy} label="Create" />
    </Modal>
  );
}

function PlanModal({ plan, plans, busy, onSubmit, onClose }: {
  plan: Plan | null; plans: Plan[]; busy: boolean; onSubmit: (p: Payload) => void; onClose: () => void;
}) {
  const editing = !!plan;
  const freeSlugs = PLAN_SLUGS.filter(s => !plans.some(p => p.slug === s));
  const [f, setF] = useState({
    name: plan ? nameOf(plan.name) : '',
    slug: plan?.slug ?? freeSlugs[0] ?? '',
    monthly: plan ? String(num(plan.price_monthly)) : '',
    yearly: plan ? String(num(plan.price_yearly)) : '',
    trial: plan ? String(plan.trial_days) : '14',
    description: plan?.description ?? '',
  });
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF(p => ({ ...p, [k]: e.target.value }));

  if (!editing && freeSlugs.length === 0) {
    return (
      <Modal title="New Plan" onClose={onClose}>
        <p className="text-sm text-slate-300">
          All plan tiers already exist. To add a new tier, define its features in{' '}
          <code className="text-orange-400">PlanFeatureService.php</code> first, then add its slug to{' '}
          <code className="text-orange-400">PLAN_SLUGS</code> in this file.
        </p>
        <div className="mt-5"><button onClick={onClose} className={`${btnGhost} w-full`}>Close</button></div>
      </Modal>
    );
  }

  const submit = () => {
    const monthly = parseFloat(f.monthly);
    const yearly = parseFloat(f.yearly);
    if (!f.name.trim()) return toast.error('Name is required');
    if (!(monthly >= 0) || !(yearly >= 0)) return toast.error('Enter valid prices');
    const body: Payload = {
      name: f.name.trim(),
      price_monthly: monthly,
      price_yearly: yearly,
      trial_days: parseInt(f.trial || '0', 10),
      description: f.description.trim() || null,
    };
    if (!editing) body.slug = f.slug;
    onSubmit(body);
  };

  return (
    <Modal title={editing ? `Edit Plan — ${plan?.slug}` : 'New Plan'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Name"><input value={f.name} onChange={set('name')} className={inputCls} placeholder="Starter" /></Field>
        {!editing && (
          <Field label="Tier" hint="Features of each tier are defined in PlanFeatureService.php">
            <select value={f.slug} onChange={set('slug')} className={inputCls}>
              {freeSlugs.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Monthly Price"><input type="number" value={f.monthly} onChange={set('monthly')} className={inputCls} /></Field>
          <Field label="Yearly Price"><input type="number" value={f.yearly} onChange={set('yearly')} className={inputCls} /></Field>
        </div>
        <Field label="Trial Days"><input type="number" value={f.trial} onChange={set('trial')} className={inputCls} /></Field>
        <Field label="Description"><input value={f.description} onChange={set('description')} className={inputCls} /></Field>
      </div>
      <Actions onCancel={onClose} onSubmit={submit} busy={busy} label={editing ? 'Save' : 'Create'} />
    </Modal>
  );
}

function TenantModal({ plans, busy, onSubmit, onClose }: {
  plans: Plan[]; busy: boolean; onSubmit: (p: Payload) => void; onClose: () => void;
}) {
  const locale = useLocale();
  const activePlans = plans.filter(p => p.is_active);
  const [f, setF] = useState({
    name: '', slug: '', plan_id: '', owner_name: '', owner_email: '', owner_password: '', trial_days: '',
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF(p => ({ ...p, [k]: e.target.value }));

  const submit = () => {
    if (!f.name.trim()) return toast.error('Restaurant name is required');
    if (!/^[a-z0-9-]+$/.test(f.slug)) return toast.error('Slug: lowercase letters, numbers and dashes only');
    if (!f.plan_id) return toast.error('Choose a plan');
    if (!f.owner_name.trim()) return toast.error('Owner name is required');
    if (!/^\S+@\S+\.\S+$/.test(f.owner_email)) return toast.error('Enter a valid owner email');
    if (f.owner_password && f.owner_password.length < 8) return toast.error('Password must be at least 8 characters');

    const body: Payload = {
      name: f.name.trim(), slug: f.slug, plan_id: parseInt(f.plan_id, 10),
      owner_name: f.owner_name.trim(), owner_email: f.owner_email.trim(),
    };
    if (f.owner_password) body.owner_password = f.owner_password;
    if (f.trial_days !== '') body.trial_days = parseInt(f.trial_days, 10);
    onSubmit(body);
  };

  return (
    <Modal title="Add Restaurant" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Restaurant Name">
          <input
            value={f.name}
            onChange={e => {
              const v = e.target.value;
              setF(p => ({ ...p, name: v, slug: slugTouched ? p.slug : slugify(v) }));
            }}
            className={inputCls}
            placeholder="Burger House"
          />
        </Field>
        <Field label="Slug" hint="Used in the restaurant's menu link and X-Tenant-ID">
          <input
            value={f.slug}
            onChange={e => { setSlugTouched(true); setF(p => ({ ...p, slug: e.target.value })); }}
            className={inputCls}
            placeholder="burger-house"
          />
        </Field>
        <Field label="Plan">
          <select value={f.plan_id} onChange={set('plan_id')} className={inputCls}>
            <option value="">Select plan</option>
            {activePlans.map(p => <option key={p.id} value={p.id}>{nameOf(p.name, locale)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Owner Name"><input value={f.owner_name} onChange={set('owner_name')} className={inputCls} /></Field>
          <Field label="Owner Email"><input type="email" value={f.owner_email} onChange={set('owner_email')} className={inputCls} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Password" hint="Leave empty to auto-generate">
            <input type="password" value={f.owner_password} onChange={set('owner_password')} className={inputCls} placeholder="Auto" />
          </Field>
          <Field label="Trial Days" hint="Empty = plan default">
            <input type="number" value={f.trial_days} onChange={set('trial_days')} className={inputCls} />
          </Field>
        </div>
      </div>
      <Actions onCancel={onClose} onSubmit={submit} busy={busy} label="Create" />
    </Modal>
  );
}

function RenewModal({ tenant, plans, busy, onSubmit, onClose }: {
  tenant: Tenant; plans: Plan[]; busy: boolean; onSubmit: (p: Payload) => void; onClose: () => void;
}) {
  const locale = useLocale();
  const activePlans = plans.filter(p => p.is_active);
  const initial = activePlans.find(p => p.id === tenant.plan?.id)?.id ?? activePlans[0]?.id ?? '';
  const [planId, setPlanId] = useState(String(initial));
  const [months, setMonths] = useState('1');
  const [note, setNote] = useState('');
  const chosen = activePlans.find(p => String(p.id) === planId);
  const estimate = chosen ? num(chosen.price_monthly) * (parseInt(months, 10) || 0) : 0;

  const submit = () => {
    if (!planId) return toast.error('Choose a plan');
    onSubmit({ plan_id: parseInt(planId, 10), months: parseInt(months, 10), note: note.trim() || null });
  };

  return (
    <Modal title={`Renew — ${tenant.name}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Plan">
          <select value={planId} onChange={e => setPlanId(e.target.value)} className={inputCls}>
            {activePlans.map(p => <option key={p.id} value={p.id}>{nameOf(p.name, locale)}</option>)}
          </select>
        </Field>
        <Field label="Months" hint={chosen ? `Estimated amount: ${estimate} ${chosen.currency}` : undefined}>
          <select value={months} onChange={e => setMonths(e.target.value)} className={inputCls}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Note (optional)">
          <input value={note} onChange={e => setNote(e.target.value)} className={inputCls} placeholder="Paid via InstaPay" maxLength={255} />
        </Field>
      </div>
      <p className="text-xs text-slate-500 mt-3">If the subscription is still active, the new months are added after its current end date.</p>
      <Actions onCancel={onClose} onSubmit={submit} busy={busy} label="Renew" />
    </Modal>
  );
}

function ChangePlanModal({ tenant, plans, busy, onSubmit, onClose }: {
  tenant: Tenant; plans: Plan[]; busy: boolean; onSubmit: (p: Payload) => void; onClose: () => void;
}) {
  const locale = useLocale();
  const options = plans.filter(p => p.is_active && p.id !== tenant.plan?.id);
  const [planId, setPlanId] = useState(String(options[0]?.id ?? ''));

  return (
    <Modal title={`Change Plan — ${tenant.name}`} onClose={onClose}>
      <p className="text-sm text-slate-400 mb-3">Current plan: <span className="text-white">{nameOf(tenant.plan?.name, locale)}</span></p>
      <Field label="New plan" hint="ERP is turned off automatically if the new plan does not include it.">
        <select value={planId} onChange={e => setPlanId(e.target.value)} className={inputCls}>
          {options.map(p => <option key={p.id} value={p.id}>{nameOf(p.name, locale)}</option>)}
        </select>
      </Field>
      <Actions
        onCancel={onClose}
        onSubmit={() => (planId ? onSubmit({ plan_id: parseInt(planId, 10) }) : toast.error('Choose a plan'))}
        busy={busy}
        label="Change"
      />
    </Modal>
  );
}

function DetailsModal({ tenant, onClose }: { tenant: Tenant; onClose: () => void }) {
  const [data, setData] = useState<TenantDetailsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    saApi.get(`/sa/tenants/${tenant.id}`, { headers: authHeaders() })
      .then((r: { data: TenantDetailsData }) => setData(r.data))
      .catch((e: unknown) => setError(apiError(e, 'Failed to load details')));
  }, [tenant.id]);

  const row = (label: string, value: ReactNode) => (
    <div className="flex justify-between text-sm py-1.5 border-b border-slate-700/60">
      <span className="text-slate-400">{label}</span><span className="text-white text-end">{value}</span>
    </div>
  );

  return (
    <Modal title={tenant.name} onClose={onClose}>
      {error && <p className="text-red-400 text-sm">{error}</p>}
      {!data && !error && <p className="text-slate-400 text-sm">Loading…</p>}
      {data && (
        <div className="space-y-4">
          <div>
            {row('Slug', data.tenant.slug)}
            {row('Owner', data.owner ? `${data.owner.name} (${data.owner.email})` : '—')}
            {row('Subscription', data.tenant.subscription_status)}
            {row('Ends', `${fmtDate(data.tenant.subscription_ends_at)} (${data.tenant.days_remaining} days)`)}
            {row('Created', fmtDate(data.tenant.created_at))}
          </div>
          <div>
            <h3 className="text-sm font-bold text-white mb-2">Recent subscription activity</h3>
            {data.logs.length === 0 && <p className="text-xs text-slate-500">No activity yet.</p>}
            <div className="space-y-1.5">
              {data.logs.map(l => (
                <div key={l.id} className="text-xs bg-slate-700/40 rounded-lg px-3 py-2 flex justify-between gap-3">
                  <span className="text-slate-200">
                    {l.action}{l.months ? ` · ${l.months}m` : ''}{l.amount ? ` · ${num(l.amount)} EGP` : ''}
                    {l.note ? <span className="text-slate-400"> — {l.note}</span> : null}
                  </span>
                  <span className="text-slate-500 shrink-0">{fmtDate(l.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="mt-5"><button onClick={onClose} className={`${btnGhost} w-full`}>Close</button></div>
    </Modal>
  );
}

function CredentialsModal({ data, onClose }: { data: Credentials; onClose: () => void }) {
  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(() => toast.success('Copied'), () => toast.error('Copy failed'));

  const line = (label: string, value: string) => (
    <div className="flex items-center justify-between gap-3 bg-slate-900 rounded-xl px-4 py-2.5">
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-sm text-white break-all">{value}</p>
      </div>
      <button onClick={() => copy(value)} aria-label={`Copy ${label}`} className="text-slate-400 hover:text-white shrink-0">
        <Copy className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <Modal title="Restaurant created" onClose={onClose}>
      <p className="text-sm text-yellow-400 mb-3">Copy these credentials now — the password will not be shown again.</p>
      <div className="space-y-2">
        {line('Email', data.email)}
        {line('Password', data.password)}
        {line('Login URL', data.login_url)}
      </div>
      <div className="mt-5"><button onClick={onClose} className={`${btnPrimary} w-full`}>Done</button></div>
    </Modal>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function SuperAdminDashboard() {
  const locale = useLocale();
  const router = useRouter();
  const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH ?? 'sa-admin';

  const [stats, setStats] = useState<Stats | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [admin, setAdmin] = useState<{ email?: string } | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const closeModal = () => setModal(null);

  const logout = useCallback((revoke = true) => {
    // بنلغي التوكن في السيرفر كمان (مش بس نمسحه من المتصفح)
    if (revoke) saApi.post('/sa/auth/logout', {}, { headers: authHeaders() }).catch(() => undefined);
    localStorage.removeItem('sa_token');
    localStorage.removeItem('sa_admin');
    document.cookie = 'sa_token=; max-age=0; path=/';
    router.push(`/${locale}/${saPath}`);
  }, [locale, router, saPath]);

  const loadData = useCallback(async () => {
    try {
      const [s, t, p, pr] = await Promise.all([
        saApi.get('/sa/dashboard', { headers: authHeaders() }),
        saApi.get('/sa/tenants', { headers: authHeaders() }),
        saApi.get('/sa/plans', { headers: authHeaders() }),
        saApi.get('/sa/promo-codes', { headers: authHeaders() }),
      ]);
      setStats(s.data.stats ?? null);
      setTenants(pickArray<Tenant>(t.data, 'tenants'));
      setPlans(pickArray<Plan>(p.data, 'plans'));
      setPromos(pickArray<PromoCode>(pr.data, 'promos'));
    } catch (err: any) {
      if (err?.response?.status === 401) logout(false);
      else toast.error(apiError(err, 'Failed to load data'));
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    const token = localStorage.getItem('sa_token');
    if (!token) { router.push(`/${locale}/${saPath}`); return; }
    try { setAdmin(JSON.parse(localStorage.getItem('sa_admin') ?? '{}')); } catch { setAdmin({}); }
    saApi.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    loadData();
  }, [locale, router, saPath, loadData]);

  // بينفّذ أي عملية: يقفل الزرار أثناء التنفيذ، يعرض رسالة الخطأ الحقيقية، ويحدّث البيانات
  const run = async (key: string, fn: () => Promise<unknown>, okMsg?: string): Promise<boolean> => {
    setBusy(key);
    try {
      await fn();
      if (okMsg) toast.success(okMsg);
      await loadData();
      return true;
    } catch (err: any) {
      if (err?.response?.status === 401) logout(false);
      else toast.error(apiError(err));
      return false;
    } finally {
      setBusy(null);
    }
  };

  /* ── Actions ── */

  const toggleStatus = (t: Tenant) => {
    if (t.is_active && !confirm(`Deactivate "${t.name}"? Their staff will lose access immediately.`)) return;
    run(`status-${t.id}`, () => saApi.patch(`/sa/tenants/${t.id}/toggle-status`, {}, { headers: authHeaders() }), 'Status updated');
  };

  const toggleERP = (t: Tenant) =>
    run(`erp-${t.id}`, () => saApi.patch(`/sa/tenants/${t.id}/toggle-erp`, {}, { headers: authHeaders() }), 'ERP updated');

  const togglePlan = (p: Plan) =>
    run(`plan-toggle-${p.id}`, () => saApi.patch(`/sa/plans/${p.id}/toggle-status`, {}, { headers: authHeaders() }));

  const togglePromo = (id: number) =>
    run(`promo-toggle-${id}`, () => saApi.patch(`/sa/promo-codes/${id}/toggle-status`, {}, { headers: authHeaders() }));

  const deletePromo = (id: number) => {
    if (!confirm('Delete this promo code?')) return;
    run(`promo-del-${id}`, () => saApi.delete(`/sa/promo-codes/${id}`, { headers: authHeaders() }), 'Deleted');
  };

  const createPromo = async (payload: Payload) => {
    if (await run('promo', () => saApi.post('/sa/promo-codes', payload, { headers: authHeaders() }), 'Promo created')) closeModal();
  };

  const savePlan = async (plan: Plan | null, payload: Payload) => {
    const ok = await run(
      'plan',
      () => (plan
        ? saApi.put(`/sa/plans/${plan.id}`, payload, { headers: authHeaders() })
        : saApi.post('/sa/plans', payload, { headers: authHeaders() })),
      plan ? 'Plan updated' : 'Plan created',
    );
    if (ok) closeModal();
  };

  const createTenant = async (payload: Payload) => {
    const out: { cred: Credentials | null } = { cred: null };
    const ok = await run('tenant', async () => {
      const res = await saApi.post('/sa/tenants', payload, { headers: authHeaders() });
      out.cred = res.data?.credentials ?? null;
    }, 'Restaurant created');
    if (ok) setModal(out.cred ? { type: 'credentials', data: out.cred } : null);
  };

  const renewTenant = async (t: Tenant, payload: Payload) => {
    if (await run('renew', () => saApi.post(`/sa/tenants/${t.id}/renew`, payload, { headers: authHeaders() }), 'Subscription renewed')) closeModal();
  };

  const changePlan = async (t: Tenant, payload: Payload) => {
    if (await run('change-plan', () => saApi.post(`/sa/tenants/${t.id}/change-plan`, payload, { headers: authHeaders() }), 'Plan changed')) closeModal();
  };

  const impersonate = async (t: Tenant) => {
    if (!confirm(`Log in as the owner of "${t.name}"?\nThis action is recorded in the audit log.`)) return;
    const win = window.open('about:blank', '_blank'); // بنفتح التبويب الأول عشان المتصفح مايمنعوش
    const ok = await run(`imp-${t.id}`, async () => {
      const res = await saApi.post(`/sa/tenants/${t.id}/impersonate`, {}, { headers: authHeaders() });
      localStorage.setItem(RESTAURANT_TOKEN_KEY, res.data.token);
      localStorage.setItem(RESTAURANT_TENANT_KEY, t.slug);
      if (win) win.location.href = `/${locale}/dashboard`;
    }, 'Impersonation started (valid for 2 hours)');
    if (!ok) win?.close();
  };

  /* ── Derived ── */

  const planHasErp = (t: Tenant) => plans.find(p => p.slug === t.plan?.slug)?.features?.erp === true;

  const q = search.trim().toLowerCase();
  const filteredTenants = tenants.filter(t =>
    (statusFilter === 'all' || t.subscription_status === statusFilter) &&
    (!q || [t.name, t.slug, t.email].some(v => (v ?? '').toLowerCase().includes(q))));

  const expiringSoon = tenants.filter(t =>
    t.is_active && ['active', 'trial'].includes(t.subscription_status) && t.days_remaining <= 7);

  const TABS: { key: Tab; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'tenants', label: `Restaurants (${tenants.length})` },
    { key: 'plans', label: `Plans (${plans.length})` },
    { key: 'promos', label: `Promo Codes (${promos.length})` },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900">
        <div className="animate-spin w-10 h-10 border-4 border-slate-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-slate-400" />
              <h1 className="text-lg font-bold">Deebix Admin</h1>
            </div>
            <div className="flex gap-1 bg-slate-700 rounded-xl p-1">
              {TABS.map(t => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    tab === t.key ? 'bg-slate-500 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-slate-400 text-sm">{admin?.email}</span>
            <button onClick={() => logout()} aria-label="Log out" className="text-slate-400 hover:text-white">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* ───── Dashboard ───── */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Restaurants', value: stats?.total_tenants, color: 'text-blue-400', bg: 'bg-blue-500/10' },
                { label: 'Active', value: stats?.active_tenants, color: 'text-green-400', bg: 'bg-green-500/10' },
                { label: 'On Trial', value: stats?.on_trial, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
                { label: 'ERP Enabled', value: stats?.erp_enabled, color: 'text-purple-400', bg: 'bg-purple-500/10' },
                { label: 'Plans', value: stats?.total_plans, color: 'text-orange-400', bg: 'bg-orange-500/10' },
                { label: 'Total Orders', value: stats?.total_orders, color: 'text-pink-400', bg: 'bg-pink-500/10' },
              ].map(s => (
                <div key={s.label} className={`${s.bg} rounded-2xl border border-slate-700 p-5`}>
                  <p className={`text-3xl font-bold ${s.color}`}>{s.value ?? '-'}</p>
                  <p className="text-slate-400 text-sm mt-1">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6">
                <h3 className="font-bold text-white mb-4">Expiring within 7 days ({expiringSoon.length})</h3>
                {expiringSoon.length === 0 && <p className="text-sm text-slate-500">Nothing expiring soon.</p>}
                <div className="space-y-2">
                  {expiringSoon.map(t => (
                    <div key={t.id} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-xl">
                      <div>
                        <p className="font-medium text-white text-sm">{t.name}</p>
                        <p className="text-xs text-slate-400">{fmtDate(t.subscription_ends_at)} · {t.days_remaining} days left</p>
                      </div>
                      <button onClick={() => setModal({ type: 'renew', tenant: t })} className={smallBtn}>Renew</button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6">
                <h3 className="font-bold text-white mb-4">Recent Restaurants</h3>
                <div className="space-y-2">
                  {tenants.slice(0, 5).map(t => (
                    <div key={t.id} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-xl">
                      <div>
                        <p className="font-medium text-white text-sm">{t.name}</p>
                        <p className="text-xs text-slate-400">{t.email ?? t.slug}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={pill(t.is_active)}>{t.is_active ? 'Active' : 'Inactive'}</span>
                        <span className="text-xs text-slate-400">{nameOf(t.plan?.name, locale)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ───── Tenants ───── */}
        {tab === 'tenants' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">Restaurants</h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm outline-none [color-scheme:dark]"
                >
                  {['all', 'trial', 'active', 'expired', 'cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm outline-none focus:border-slate-500 w-64"
                  placeholder="Search name, slug, email…"
                />
                <button
                  onClick={() => setModal({ type: 'tenant' })}
                  className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-xl text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Add Restaurant
                </button>
              </div>
            </div>

            <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-700/50">
                    <tr>
                      {['Restaurant', 'Email', 'Plan', 'Subscription', 'Active', 'ERP', 'Actions'].map(h => (
                        <th key={h} className="text-start py-3 px-4 text-sm font-medium text-slate-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {filteredTenants.length === 0 && (
                      <tr><td colSpan={7} className="py-8 text-center text-sm text-slate-500">No restaurants found.</td></tr>
                    )}
                    {filteredTenants.map(t => (
                      <tr key={t.id} className="hover:bg-slate-700/30">
                        <td className="py-3 px-4">
                          <p className="font-medium text-white text-sm">{t.name}</p>
                          <p className="text-xs text-slate-400">{t.slug}</p>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-400">{t.email ?? '—'}</td>
                        <td className="py-3 px-4 text-sm text-slate-300">{nameOf(t.plan?.name, locale)}</td>
                        <td className="py-3 px-4">
                          <span className={`text-xs px-2 py-1 rounded-full ${STATUS_STYLES[t.subscription_status] ?? 'bg-slate-600 text-slate-300'}`}>
                            {t.subscription_status}
                          </span>
                          <p className="text-xs text-slate-400 mt-1">{fmtDate(t.subscription_ends_at)} · {t.days_remaining}d</p>
                        </td>
                        <td className="py-3 px-4">
                          <button onClick={() => toggleStatus(t)} disabled={busy === `status-${t.id}`} aria-label="Toggle active">
                            {t.is_active
                              ? <ToggleRight className="w-6 h-6 text-green-400" />
                              : <ToggleLeft className="w-6 h-6 text-slate-400" />}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => toggleERP(t)}
                            disabled={busy === `erp-${t.id}` || (!t.erp_enabled && !planHasErp(t))}
                            title={!t.erp_enabled && !planHasErp(t) ? 'Plan does not include ERP' : undefined}
                            className={`text-xs px-2 py-1 rounded-lg border transition-all disabled:opacity-40 ${
                              t.erp_enabled
                                ? 'border-purple-500 text-purple-400 hover:bg-purple-500/10'
                                : 'border-slate-600 text-slate-400 hover:bg-slate-700'
                            }`}
                          >
                            {t.erp_enabled ? 'ON' : 'OFF'}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button onClick={() => setModal({ type: 'details', tenant: t })} className={smallBtn}>Details</button>
                            <button onClick={() => setModal({ type: 'renew', tenant: t })} className={smallBtn}>Renew</button>
                            <button onClick={() => setModal({ type: 'changePlan', tenant: t })} className={smallBtn}>Plan</button>
                            <button
                              onClick={() => impersonate(t)}
                              disabled={busy === `imp-${t.id}`}
                              title="Log in as owner"
                              aria-label="Log in as owner"
                              className={smallBtn}
                            >
                              <LogIn className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ───── Plans ───── */}
        {tab === 'plans' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Plans</h2>
              <button
                onClick={() => setModal({ type: 'plan', plan: null })}
                className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-xl text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> New Plan
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.map(plan => (
                <div key={plan.id} className="bg-slate-800 rounded-2xl border border-slate-700 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-white">{nameOf(plan.name, locale)}</h3>
                      <p className="text-xs text-slate-500">{plan.slug}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setModal({ type: 'plan', plan })} aria-label="Edit plan" className="text-slate-400 hover:text-white">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => togglePlan(plan)} disabled={busy === `plan-toggle-${plan.id}`}>
                        <span className={pill(plan.is_active)}>{plan.is_active ? 'Active' : 'Inactive'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    {[
                      ['Monthly', `${num(plan.price_monthly)} ${plan.currency}`],
                      ['Yearly', `${num(plan.price_yearly)} ${plan.currency}`],
                      ['Trial', `${plan.trial_days} days`],
                      ['Restaurants', String(plan.tenants_count ?? 0)],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between">
                        <span className="text-slate-400">{k}</span><span className="text-white font-medium">{v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(plan.features ?? {}).map(([k, v]) => {
                      if (v === false) return null;
                      const label = v === true ? k : `${k}: ${limitLabel(v)}`;
                      return <span key={k} className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">{label}</span>;
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ───── Promo codes ───── */}
        {tab === 'promos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Platform Promo Codes</h2>
              <button
                onClick={() => setModal({ type: 'promo' })}
                className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-xl text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> New Code
              </button>
            </div>
            <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-700/50">
                  <tr>
                    {['Code', 'Discount', 'Usage', 'Expires', 'Status', 'Actions'].map(h => (
                      <th key={h} className="text-start py-3 px-4 text-sm font-medium text-slate-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {promos.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-500">No promo codes yet.</td></tr>
                  )}
                  {promos.map(promo => (
                    <tr key={promo.id} className="hover:bg-slate-700/30">
                      <td className="py-3 px-4 font-bold text-orange-400">{promo.code}</td>
                      <td className="py-3 px-4 text-sm text-white">
                        {promo.discount_value}{promo.discount_type === 'percentage' ? '%' : ' EGP'}
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-400">{promo.used_count ?? 0} / {promo.max_uses ?? '∞'}</td>
                      <td className="py-3 px-4 text-sm text-slate-400">{promo.expires_at ? fmtDate(promo.expires_at) : '∞'}</td>
                      <td className="py-3 px-4"><span className={pill(promo.is_active)}>{promo.is_active ? 'Active' : 'Inactive'}</span></td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button onClick={() => togglePromo(promo.id)} disabled={busy === `promo-toggle-${promo.id}`} aria-label="Toggle promo">
                            {promo.is_active
                              ? <ToggleRight className="w-5 h-5 text-green-400" />
                              : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                          </button>
                          <button onClick={() => deletePromo(promo.id)} aria-label="Delete promo">
                            <Trash2 className="w-4 h-4 text-red-400 hover:text-red-300" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ───── Modals ───── */}
      {modal?.type === 'promo' && <PromoModal busy={busy === 'promo'} onSubmit={createPromo} onClose={closeModal} />}
      {modal?.type === 'plan' && (
        <PlanModal plan={modal.plan} plans={plans} busy={busy === 'plan'} onSubmit={p => savePlan(modal.plan, p)} onClose={closeModal} />
      )}
      {modal?.type === 'tenant' && <TenantModal plans={plans} busy={busy === 'tenant'} onSubmit={createTenant} onClose={closeModal} />}
      {modal?.type === 'renew' && (
        <RenewModal tenant={modal.tenant} plans={plans} busy={busy === 'renew'} onSubmit={p => renewTenant(modal.tenant, p)} onClose={closeModal} />
      )}
      {modal?.type === 'changePlan' && (
        <ChangePlanModal tenant={modal.tenant} plans={plans} busy={busy === 'change-plan'} onSubmit={p => changePlan(modal.tenant, p)} onClose={closeModal} />
      )}
      {modal?.type === 'details' && <DetailsModal tenant={modal.tenant} onClose={closeModal} />}
      {modal?.type === 'credentials' && <CredentialsModal data={modal.data} onClose={closeModal} />}
    </div>
  );
}