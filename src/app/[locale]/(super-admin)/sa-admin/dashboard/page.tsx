'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { saApi } from '@/lib/api';
import {
  Users, Package, Tag, ToggleLeft, ToggleRight,
  LogOut, Shield, Plus, Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Stats {
  total_tenants: number;
  active_tenants: number;
  on_trial: number;
  erp_enabled: number;
  total_plans: number;
  total_orders: number;
}

interface Tenant {
  id: number;
  name: string;
  slug: string;
  email: string;
  phone: string;
  is_active: boolean;
  erp_enabled: boolean;
  plan: { name: { ar: string; en: string } | string; slug: string } | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  created_at: string;
}

interface Plan {
  id: number;
  name: { ar: string; en: string } | string;
  slug: string;
  price_monthly: number;
  price_yearly: number;
  trial_days: number;
  max_branches: number;
  max_menu_items: number;
  is_active: boolean;
  features: string[];
}

interface PromoCode {
  id: number;
  code: string;
  discount_type: string;
  discount_value: number;
  used_count: number;
  max_uses: number | null;
  expires_at: string | null;
  is_active: boolean;
}

type Tab = 'dashboard' | 'tenants' | 'plans' | 'promos';

export default function SuperAdminDashboard() {
  const locale = useLocale();
  const router = useRouter();
  const [stats, setStats]     = useState<Stats | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans]     = useState<Plan[]>([]);
  const [promos, setPromos]   = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab]         = useState<Tab>('dashboard');
  const [admin, setAdmin]     = useState<any>(null);
  const [search, setSearch]   = useState('');

  // Modals
  const [showPromoModal, setShowPromoModal]   = useState(false);
  const [showPlanModal, setShowPlanModal]     = useState(false);
  const [showTenantModal, setShowTenantModal] = useState(false);

  // Forms
  const [promoForm, setPromoForm] = useState({
    code: '', discount_type: 'percentage', discount_value: '',
    max_uses: '', expires_at: '',
  });

  const [planForm, setPlanForm] = useState({
    name_ar: '', name_en: '', slug: '',
    price_monthly: '', price_yearly: '',
    trial_days: '14', max_branches: '1', max_menu_items: '50',
    features: '',
  });

  const [tenantForm, setTenantForm] = useState({
    name: '', slug: '', email: '', phone: '',
    admin_name: '', password: '', plan_id: '',
    billing_cycle: 'monthly',
  });

  useEffect(() => {
    const token  = localStorage.getItem('sa_token');
    const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH ?? 'sa-admin';
    if (!token) { router.push(`/${locale}/${saPath}`); return; }
    setAdmin(JSON.parse(localStorage.getItem('sa_admin') ?? '{}'));
    saApi.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    loadData();
  }, [locale, router]);

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('sa_token')}`
  });

  const loadData = async () => {
    try {
      const [statsRes, tenantsRes, plansRes, promosRes] = await Promise.all([
        saApi.get('/sa/dashboard',   { headers: getHeaders() }),
        saApi.get('/sa/tenants',     { headers: getHeaders() }),
        saApi.get('/sa/plans',       { headers: getHeaders() }),
        saApi.get('/sa/promo-codes', { headers: getHeaders() }),
      ]);
      setStats(statsRes.data.stats);
      setTenants(tenantsRes.data.data ?? tenantsRes.data);
      setPlans(plansRes.data ?? []);
      setPromos(promosRes.data ?? []);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (tenant: Tenant) => {
    try {
      await saApi.patch(`/sa/tenants/${tenant.id}/toggle-status`, {}, { headers: getHeaders() });
      toast.success('Status updated');
      loadData();
    } catch { toast.error('Failed'); }
  };

  const toggleERP = async (tenant: Tenant) => {
    try {
      await saApi.patch(`/sa/tenants/${tenant.id}/toggle-erp`, {}, { headers: getHeaders() });
      toast.success('ERP updated');
      loadData();
    } catch { toast.error('Failed'); }
  };

  const togglePromo = async (id: number) => {
    try {
      await saApi.patch(`/sa/promo-codes/${id}/toggle-status`, {}, { headers: getHeaders() });
      loadData();
    } catch { toast.error('Failed'); }
  };

  const deletePromo = async (id: number) => {
    if (!confirm('Are you sure?')) return;
    try {
      await saApi.delete(`/sa/promo-codes/${id}`, { headers: getHeaders() });
      toast.success('Deleted');
      loadData();
    } catch { toast.error('Failed'); }
  };

  const togglePlanStatus = async (plan: Plan) => {
    try {
      await saApi.patch(`/sa/plans/${plan.id}/toggle-status`, {}, { headers: getHeaders() });
      loadData();
    } catch { toast.error('Failed'); }
  };

  const createPromo = async () => {
    try {
      await saApi.post('/sa/promo-codes', {
        code:           promoForm.code,
        discount_type:  promoForm.discount_type,
        discount_value: parseFloat(promoForm.discount_value),
        max_uses:       promoForm.max_uses ? parseInt(promoForm.max_uses) : null,
        expires_at:     promoForm.expires_at || null,
      }, { headers: getHeaders() });
      toast.success('Promo created');
      setShowPromoModal(false);
      setPromoForm({ code: '', discount_type: 'percentage', discount_value: '', max_uses: '', expires_at: '' });
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    }
  };

  const createPlan = async () => {
    try {
      await saApi.post('/sa/plans', {
        name:           { ar: planForm.name_ar, en: planForm.name_en },
        slug:           planForm.slug,
        price_monthly:  parseFloat(planForm.price_monthly),
        price_yearly:   parseFloat(planForm.price_yearly),
        trial_days:     parseInt(planForm.trial_days),
        max_branches:   parseInt(planForm.max_branches),
        max_menu_items: parseInt(planForm.max_menu_items),
        features:       planForm.features.split(',').map(f => f.trim()).filter(Boolean),
      }, { headers: getHeaders() });
      toast.success('Plan created');
      setShowPlanModal(false);
      setPlanForm({ name_ar: '', name_en: '', slug: '', price_monthly: '', price_yearly: '', trial_days: '14', max_branches: '1', max_menu_items: '50', features: '' });
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    }
  };

  const createTenant = async () => {
    try {
      await saApi.post('/onboarding/register', {
        restaurant_name: tenantForm.name,
        slug:            tenantForm.slug,
        email:           tenantForm.email,
        phone:           tenantForm.phone,
        admin_name:      tenantForm.admin_name,
        password:        tenantForm.password,
        plan_id:         parseInt(tenantForm.plan_id),
        billing_cycle:   tenantForm.billing_cycle,
      }, { headers: getHeaders() });
      toast.success('Restaurant created');
      setShowTenantModal(false);
      setTenantForm({ name: '', slug: '', email: '', phone: '', admin_name: '', password: '', plan_id: '', billing_cycle: 'monthly' });
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('sa_token');
    localStorage.removeItem('sa_admin');
    document.cookie = 'sa_token=; max-age=0; path=/';
    const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH ?? 'sa-admin';
    router.push(`/${locale}/${saPath}`);
  };

  const getPlanName = (plan: any) => {
    if (!plan) return '-';
    if (typeof plan.name === 'string') return plan.name;
    return locale === 'ar' ? plan.name.ar : plan.name.en;
  };

  const filteredTenants = tenants.filter(t =>
    !search ||
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.email.toLowerCase().includes(search.toLowerCase()) ||
    t.slug.toLowerCase().includes(search.toLowerCase())
  );

  const TABS: { key: Tab; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'tenants',   label: `Restaurants (${tenants.length})` },
    { key: 'plans',     label: `Plans (${plans.length})` },
    { key: 'promos',    label: `Promo Codes (${promos.length})` },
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
            <button onClick={logout} className="text-slate-400 hover:text-white">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">

        {/* Dashboard Tab */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Restaurants', value: stats?.total_tenants,  color: 'text-blue-400',   bg: 'bg-blue-500/10' },
                { label: 'Active',            value: stats?.active_tenants, color: 'text-green-400',  bg: 'bg-green-500/10' },
                { label: 'On Trial',          value: stats?.on_trial,       color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
                { label: 'ERP Enabled',       value: stats?.erp_enabled,    color: 'text-purple-400', bg: 'bg-purple-500/10' },
                { label: 'Plans',             value: stats?.total_plans,    color: 'text-orange-400', bg: 'bg-orange-500/10' },
                { label: 'Total Orders',      value: stats?.total_orders,   color: 'text-pink-400',   bg: 'bg-pink-500/10' },
              ].map((s, i) => (
                <div key={i} className={`${s.bg} rounded-2xl border border-slate-700 p-5`}>
                  <p className={`text-3xl font-bold ${s.color}`}>{s.value ?? '-'}</p>
                  <p className="text-slate-400 text-sm mt-1">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6">
              <h3 className="font-bold text-white mb-4">Recent Restaurants</h3>
              <div className="space-y-3">
                {tenants.slice(0, 5).map(tenant => (
                  <div key={tenant.id} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-xl">
                    <div>
                      <p className="font-medium text-white text-sm">{tenant.name}</p>
                      <p className="text-xs text-slate-400">{tenant.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        tenant.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                      }`}>
                        {tenant.is_active ? 'Active' : 'Inactive'}
                      </span>
                      <span className="text-xs text-slate-400">{getPlanName(tenant.plan)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tenants Tab */}
        {tab === 'tenants' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Restaurants</h2>
              <div className="flex gap-2">
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm outline-none focus:border-slate-500 w-64"
                  placeholder="Search restaurants..."
                />
                <button
                  onClick={() => setShowTenantModal(true)}
                  className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-xl text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Add Restaurant
                </button>
              </div>
            </div>
            <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-700/50">
                    <tr>
                      {['Restaurant', 'Email', 'Plan', 'Trial/Sub', 'Status', 'ERP', 'Actions'].map(h => (
                        <th key={h} className="text-start py-3 px-4 text-sm font-medium text-slate-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {filteredTenants.map(tenant => (
                      <tr key={tenant.id} className="hover:bg-slate-700/30">
                        <td className="py-3 px-4">
                          <p className="font-medium text-white text-sm">{tenant.name}</p>
                          <p className="text-xs text-slate-400">{tenant.slug}</p>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-400">{tenant.email}</td>
                        <td className="py-3 px-4 text-sm text-slate-300">{getPlanName(tenant.plan)}</td>
                        <td className="py-3 px-4 text-xs text-slate-400">
                          {tenant.trial_ends_at && (
                            <p>Trial: {new Date(tenant.trial_ends_at).toLocaleDateString()}</p>
                          )}
                          {tenant.subscription_ends_at && (
                            <p>Sub: {new Date(tenant.subscription_ends_at).toLocaleDateString()}</p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`text-xs px-2 py-1 rounded-full ${
                            tenant.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                          }`}>
                            {tenant.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`text-xs px-2 py-1 rounded-full ${
                            tenant.erp_enabled ? 'bg-purple-500/20 text-purple-400' : 'bg-slate-600 text-slate-400'
                          }`}>
                            {tenant.erp_enabled ? 'ON' : 'OFF'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <button onClick={() => toggleStatus(tenant)}>
                              {tenant.is_active
                                ? <ToggleRight className="w-5 h-5 text-green-400" />
                                : <ToggleLeft className="w-5 h-5 text-slate-400" />
                              }
                            </button>
                            <button
                              onClick={() => toggleERP(tenant)}
                              className={`text-xs px-2 py-1 rounded-lg border transition-all ${
                                tenant.erp_enabled
                                  ? 'border-purple-500 text-purple-400 hover:bg-purple-500/10'
                                  : 'border-slate-600 text-slate-400 hover:bg-slate-700'
                              }`}
                            >
                              ERP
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

        {/* Plans Tab */}
        {tab === 'plans' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Plans</h2>
              <button
                onClick={() => setShowPlanModal(true)}
                className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-xl text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                New Plan
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {plans.map(plan => (
                <div key={plan.id} className="bg-slate-800 rounded-2xl border border-slate-700 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-white">{getPlanName(plan)}</h3>
                    <button onClick={() => togglePlanStatus(plan)}>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        plan.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                      }`}>
                        {plan.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </button>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Monthly</span>
                      <span className="text-white font-medium">{plan.price_monthly} EGP</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Yearly</span>
                      <span className="text-white font-medium">{plan.price_yearly} EGP</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Trial</span>
                      <span className="text-white">{plan.trial_days} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Branches</span>
                      <span className="text-white">{plan.max_branches}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Menu Items</span>
                      <span className="text-white">{plan.max_menu_items}</span>
                    </div>
                  </div>
                  {plan.features && (
                    <div className="flex flex-wrap gap-1">
                      {plan.features.map((f, i) => (
                        <span key={i} className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">{f}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Promo Codes Tab */}
        {tab === 'promos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Platform Promo Codes</h2>
              <button
                onClick={() => setShowPromoModal(true)}
                className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-xl text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                New Code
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
                  {promos.map(promo => (
                    <tr key={promo.id} className="hover:bg-slate-700/30">
                      <td className="py-3 px-4 font-bold text-orange-400">{promo.code}</td>
                      <td className="py-3 px-4 text-sm text-white">
                        {promo.discount_value}{promo.discount_type === 'percentage' ? '%' : ' EGP'}
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-400">
                        {promo.used_count} / {promo.max_uses ?? '∞'}
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-400">
                        {promo.expires_at ? new Date(promo.expires_at).toLocaleDateString() : '∞'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          promo.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {promo.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button onClick={() => togglePromo(promo.id)}>
                            {promo.is_active
                              ? <ToggleRight className="w-5 h-5 text-green-400" />
                              : <ToggleLeft className="w-5 h-5 text-slate-400" />
                            }
                          </button>
                          <button onClick={() => deletePromo(promo.id)}>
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

      {/* Promo Modal */}
      {showPromoModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-white mb-4">New Platform Promo Code</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Code</label>
                <input
                  value={promoForm.code}
                  onChange={e => setPromoForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none uppercase"
                  placeholder="SAVE50"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Type</label>
                  <select
                    value={promoForm.discount_type}
                    onChange={e => setPromoForm(p => ({ ...p, discount_type: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  >
                    <option value="percentage">Percentage %</option>
                    <option value="fixed">Fixed Amount</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Value</label>
                  <input
                    type="number"
                    value={promoForm.discount_value}
                    onChange={e => setPromoForm(p => ({ ...p, discount_value: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="20"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Max Uses</label>
                  <input
                    type="number"
                    value={promoForm.max_uses}
                    onChange={e => setPromoForm(p => ({ ...p, max_uses: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="Unlimited"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Expires</label>
                  <input
                    type="date"
                    value={promoForm.expires_at}
                    onChange={e => setPromoForm(p => ({ ...p, expires_at: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowPromoModal(false)}
                className="flex-1 border border-slate-600 text-slate-400 py-2.5 rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={createPromo}
                className="flex-1 bg-slate-600 hover:bg-slate-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plan Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-white mb-4">New Plan</h2>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Name (AR)</label>
                  <input
                    value={planForm.name_ar}
                    onChange={e => setPlanForm(p => ({ ...p, name_ar: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="الأساسي"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Name (EN)</label>
                  <input
                    value={planForm.name_en}
                    onChange={e => setPlanForm(p => ({ ...p, name_en: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="Starter"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Slug</label>
                <input
                  value={planForm.slug}
                  onChange={e => setPlanForm(p => ({ ...p, slug: e.target.value }))}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  placeholder="starter"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Monthly Price</label>
                  <input
                    type="number"
                    value={planForm.price_monthly}
                    onChange={e => setPlanForm(p => ({ ...p, price_monthly: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="299"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Yearly Price</label>
                  <input
                    type="number"
                    value={planForm.price_yearly}
                    onChange={e => setPlanForm(p => ({ ...p, price_yearly: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="2990"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Trial Days</label>
                  <input
                    type="number"
                    value={planForm.trial_days}
                    onChange={e => setPlanForm(p => ({ ...p, trial_days: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Branches</label>
                  <input
                    type="number"
                    value={planForm.max_branches}
                    onChange={e => setPlanForm(p => ({ ...p, max_branches: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Menu Items</label>
                  <input
                    type="number"
                    value={planForm.max_menu_items}
                    onChange={e => setPlanForm(p => ({ ...p, max_menu_items: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Features (comma separated)</label>
                <input
                  value={planForm.features}
                  onChange={e => setPlanForm(p => ({ ...p, features: e.target.value }))}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  placeholder="menu, pos, kds, crm, reports"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowPlanModal(false)}
                className="flex-1 border border-slate-600 text-slate-400 py-2.5 rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={createPlan}
                className="flex-1 bg-slate-600 hover:bg-slate-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Modal */}
      {showTenantModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-white mb-4">Add Restaurant</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Restaurant Name</label>
                <input
                  value={tenantForm.name}
                  onChange={e => setTenantForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  placeholder="Burger House"
                />
              </div>
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Slug</label>
                <input
                  value={tenantForm.slug}
                  onChange={e => setTenantForm(p => ({ ...p, slug: e.target.value }))}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  placeholder="burger-house"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Email</label>
                  <input
                    type="email"
                    value={tenantForm.email}
                    onChange={e => setTenantForm(p => ({ ...p, email: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="owner@restaurant.com"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Phone</label>
                  <input
                    value={tenantForm.phone}
                    onChange={e => setTenantForm(p => ({ ...p, phone: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="01000000000"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Admin Name</label>
                  <input
                    value={tenantForm.admin_name}
                    onChange={e => setTenantForm(p => ({ ...p, admin_name: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Password</label>
                  <input
                    type="password"
                    value={tenantForm.password}
                    onChange={e => setTenantForm(p => ({ ...p, password: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Plan</label>
                  <select
                    value={tenantForm.plan_id}
                    onChange={e => setTenantForm(p => ({ ...p, plan_id: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  >
                    <option value="">Select Plan</option>
                    {plans.map(plan => (
                      <option key={plan.id} value={plan.id}>
                        {getPlanName(plan)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-slate-400 mb-1 block">Billing</label>
                  <select
                    value={tenantForm.billing_cycle}
                    onChange={e => setTenantForm(p => ({ ...p, billing_cycle: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-600 text-white rounded-xl px-4 py-2.5 text-sm outline-none"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowTenantModal(false)}
                className="flex-1 border border-slate-600 text-slate-400 py-2.5 rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={createTenant}
                className="flex-1 bg-slate-600 hover:bg-slate-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}