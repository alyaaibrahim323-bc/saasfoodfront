'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Search, Phone, ShoppingBag, Star, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';

interface Customer {
  id: number;
  name: string | null;
  phone: string;
  email: string | null;
  loyalty_points: number;
  total_orders: number;
  total_spent: number;
  last_order_at: string | null;
}

interface CustomerDetail extends Customer {
  addresses: { id: number; label: string; address: string; is_default: boolean }[];
}

export default function CRMPage() {
  const locale = useLocale();
  const [customers, setCustomers]       = useState<Customer[]>([]);
  const [selected, setSelected]         = useState<CustomerDetail | null>(null);
  const [orders, setOrders]             = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);
  const [search, setSearch]             = useState('');
  const [loyaltyForm, setLoyaltyForm]   = useState({ type: 'earn', points: '', description: '' });
  const [showLoyalty, setShowLoyalty]   = useState(false);

  useEffect(() => {
    loadCustomers();
  }, [search]);

  const loadCustomers = async () => {
    try {
      const res = await api.get('/restaurant/customers', {
        params: search ? { search } : {}
      });
      setCustomers(res.data.data ?? res.data);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  const loadCustomerDetail = async (customer: Customer) => {
    try {
      const res = await api.get(`/restaurant/customers/${customer.id}`);
      setSelected(res.data.customer);
      setOrders(res.data.orders ?? []);
    } catch {
      toast.error('Failed to load customer details');
    }
  };

  const adjustLoyalty = async () => {
    if (!selected) return;
    try {
      await api.post(`/restaurant/customers/${selected.id}/loyalty`, {
        type:        loyaltyForm.type,
        points:      parseInt(loyaltyForm.points),
        description: loyaltyForm.description,
      });
      toast.success(locale === 'ar' ? 'تم تعديل النقاط' : 'Points adjusted');
      setShowLoyalty(false);
      loadCustomerDetail(selected);
      loadCustomers();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <h1 className="text-2xl font-bold text-slate-800">
        {locale === 'ar' ? 'إدارة العملاء' : 'Customer Management'}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Customers List */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

          {/* Search */}
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full ps-10 pe-4 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-orange-400"
                placeholder={locale === 'ar' ? 'بحث بالاسم أو الهاتف...' : 'Search by name or phone...'}
              />
            </div>
          </div>

          {/* List */}
          <div className="overflow-y-auto max-h-[600px] divide-y divide-slate-50">
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin w-6 h-6 border-4 border-orange-500 border-t-transparent rounded-full" />
              </div>
            ) : customers.length === 0 ? (
              <p className="text-center text-slate-400 py-8 text-sm">
                {locale === 'ar' ? 'لا يوجد عملاء' : 'No customers'}
              </p>
            ) : customers.map(customer => (
              <div
                key={customer.id}
                onClick={() => loadCustomerDetail(customer)}
                className={`p-4 cursor-pointer hover:bg-slate-50 transition-all ${
                  selected?.id === customer.id ? 'bg-orange-50 border-s-2 border-orange-500' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-800 text-sm">
                      {customer.name ?? (locale === 'ar' ? 'عميل' : 'Guest')}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <p className="text-xs text-slate-400">{customer.phone}</p>
                    </div>
                  </div>
                  <div className="text-end">
                    <p className="text-xs font-medium text-orange-500">{customer.loyalty_points} نقطة</p>
                    <p className="text-xs text-slate-400">{customer.total_orders} طلب</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Customer Detail */}
        <div className="lg:col-span-2">
          {!selected ? (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center h-full flex items-center justify-center">
              <div>
                <Search className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-400">
                  {locale === 'ar' ? 'اختر عميلاً من القائمة' : 'Select a customer'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">

              {/* Customer Info */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">
                      {selected.name ?? (locale === 'ar' ? 'عميل' : 'Guest')}
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">{selected.phone}</p>
                    {selected.email && <p className="text-slate-400 text-xs">{selected.email}</p>}
                  </div>
                  <button
                    onClick={() => setShowLoyalty(true)}
                    className="bg-orange-50 hover:bg-orange-100 text-orange-600 px-4 py-2 rounded-xl text-sm font-medium"
                  >
                    {locale === 'ar' ? 'تعديل النقاط' : 'Adjust Points'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: locale === 'ar' ? 'إجمالي الطلبات' : 'Total Orders', value: selected.total_orders, icon: ShoppingBag, color: 'text-blue-500' },
                    { label: locale === 'ar' ? 'إجمالي الإنفاق' : 'Total Spent', value: `${selected.total_spent} ${locale === 'ar' ? 'ج.م' : 'EGP'}`, icon: ShoppingBag, color: 'text-green-500' },
                    { label: locale === 'ar' ? 'نقاط الولاء' : 'Loyalty Points', value: selected.loyalty_points, icon: Star, color: 'text-orange-500' },
                  ].map((stat, i) => (
                    <div key={i} className="bg-slate-50 rounded-xl p-3 text-center">
                      <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
                      <p className="text-xs text-slate-500 mt-1">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Addresses */}
              {selected.addresses?.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                  <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-orange-500" />
                    {locale === 'ar' ? 'العناوين' : 'Addresses'}
                  </h3>
                  <div className="space-y-2">
                    {selected.addresses.map(addr => (
                      <div key={addr.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-2.5">
                        <div>
                          <p className="text-sm font-medium text-slate-700">{addr.label}</p>
                          <p className="text-xs text-slate-400">{addr.address}</p>
                        </div>
                        {addr.is_default && (
                          <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
                            {locale === 'ar' ? 'افتراضي' : 'Default'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Orders History */}
              {orders.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                  <h3 className="font-bold text-slate-800 mb-3">
                    {locale === 'ar' ? 'سجل الطلبات' : 'Order History'}
                  </h3>
                  <div className="space-y-2">
                    {orders.map((order: any) => (
                      <div key={order.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-2.5">
                        <div>
                          <p className="text-sm font-medium text-slate-700">{order.order_number}</p>
                          <p className="text-xs text-slate-400">
                            {new Date(order.created_at).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US')}
                          </p>
                        </div>
                        <span className="font-bold text-orange-500 text-sm">{order.total} {locale === 'ar' ? 'ج.م' : 'EGP'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </div>

      {/* Loyalty Modal */}
      {showLoyalty && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-4">
              {locale === 'ar' ? 'تعديل نقاط الولاء' : 'Adjust Loyalty Points'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'النوع' : 'Type'}
                </label>
                <select
                  value={loyaltyForm.type}
                  onChange={e => setLoyaltyForm(prev => ({ ...prev, type: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
                >
                  <option value="earn">{locale === 'ar' ? 'إضافة نقاط' : 'Add Points'}</option>
                  <option value="redeem">{locale === 'ar' ? 'استبدال نقاط' : 'Redeem Points'}</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'عدد النقاط' : 'Points'}
                </label>
                <input
                  type="number"
                  value={loyaltyForm.points}
                  onChange={e => setLoyaltyForm(prev => ({ ...prev, points: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  min={1}
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'السبب' : 'Reason'}
                </label>
                <input
                  value={loyaltyForm.description}
                  onChange={e => setLoyaltyForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder={locale === 'ar' ? 'اختياري...' : 'Optional...'}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowLoyalty(false)}
                className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                onClick={adjustLoyalty}
                className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                {locale === 'ar' ? 'تأكيد' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}