'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Plus, Trash2, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';

interface Staff {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  branch_id: number | null;
  roles: { name: string }[];
}

interface Branch {
  id: number;
  name: { ar: string; en: string };
}

const ROLE_LABELS: Record<string, { ar: string; en: string; color: string }> = {
  'restaurant-manager': { ar: 'مدير',    en: 'Manager',  color: 'bg-purple-100 text-purple-700' },
  'cashier':            { ar: 'كاشير',   en: 'Cashier',  color: 'bg-blue-100 text-blue-700' },
  'chef':               { ar: 'شيف',     en: 'Chef',     color: 'bg-orange-100 text-orange-700' },
  'delivery':           { ar: 'توصيل',   en: 'Delivery', color: 'bg-green-100 text-green-700' },
};

export default function StaffPage() {
  const locale = useLocale();
  const [staff, setStaff]         = useState<Staff[]>([]);
  const [branches, setBranches]   = useState<Branch[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    role: 'cashier', branch_id: '',
  });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [staffRes, branchRes] = await Promise.all([
        api.get('/restaurant/staff'),
        api.get('/restaurant/branches'),
      ]);
      setStaff(staffRes.data.staff ?? []);
      setBranches(branchRes.data.branches ?? []);
    } catch {
      toast.error('Failed to load');
    } finally {
      setLoading(false);
    }
  };

  const createStaff = async () => {
    try {
      await api.post('/restaurant/staff', {
        name:      form.name,
        email:     form.email,
        password:  form.password,
        role:      form.role,
        branch_id: form.branch_id ? parseInt(form.branch_id) : null,
      });
      toast.success(locale === 'ar' ? 'تم إضافة الموظف' : 'Staff added');
      setShowModal(false);
      setForm({ name: '', email: '', password: '', role: 'cashier', branch_id: '' });
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    }
  };

  const deleteStaff = async (id: number) => {
    if (!confirm(locale === 'ar' ? 'هل أنت متأكد؟' : 'Are you sure?')) return;
    try {
      await api.delete(`/restaurant/staff/${id}`);
      toast.success(locale === 'ar' ? 'تم الحذف' : 'Deleted');
      loadData();
    } catch {
      toast.error('Failed');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">
          {locale === 'ar' ? 'إدارة الموظفين' : 'Staff Management'}
        </h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          {locale === 'ar' ? 'إضافة موظف' : 'Add Staff'}
        </button>
      </div>

      {/* Staff List */}
      {staff.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
          <UserCog className="w-12 h-12 text-slate-200 mx-auto mb-3" />
          <p className="text-slate-400">
            {locale === 'ar' ? 'لا يوجد موظفون' : 'No staff members'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {[
                  locale === 'ar' ? 'الموظف' : 'Staff',
                  locale === 'ar' ? 'الدور' : 'Role',
                  locale === 'ar' ? 'الحالة' : 'Status',
                  locale === 'ar' ? 'إجراءات' : 'Actions',
                ].map((h, i) => (
                  <th key={i} className="text-start py-3 px-4 text-sm font-medium text-slate-500">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {staff.map(member => {
                const role      = member.roles?.[0]?.name ?? 'staff';
                const roleCfg   = ROLE_LABELS[role];
                return (
                  <tr key={member.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-orange-600 font-bold text-sm">
                            {member.name.charAt(0)}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-slate-800 text-sm">{member.name}</p>
                          <p className="text-xs text-slate-400">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${roleCfg?.color ?? 'bg-slate-100 text-slate-600'}`}>
                        {locale === 'ar' ? roleCfg?.ar : roleCfg?.en} 
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2.5 py-1 rounded-full ${
                        member.is_active
                          ? 'bg-green-100 text-green-600'
                          : 'bg-red-100 text-red-500'
                      }`}>
                        {member.is_active
                          ? (locale === 'ar' ? 'نشط' : 'Active')
                          : (locale === 'ar' ? 'غير نشط' : 'Inactive')
                        }
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => deleteStaff(member.id)}
                        className="text-red-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">
              {locale === 'ar' ? 'إضافة موظف' : 'Add Staff Member'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'الاسم' : 'Name'}
                </label>
                <input
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder={locale === 'ar' ? 'اسم الموظف' : 'Staff name'}
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="staff@restaurant.com"
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="••••••••"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">
                    {locale === 'ar' ? 'الدور' : 'Role'}
                  </label>
                  <select
                    value={form.role}
                    onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
                  >
                    {Object.entries(ROLE_LABELS).map(([key, val]) => (
                      <option key={key} value={key}>
                        {locale === 'ar' ? val.ar : val.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">
                    {locale === 'ar' ? 'الفرع' : 'Branch'}
                  </label>
                  <select
                    value={form.branch_id}
                    onChange={e => setForm(p => ({ ...p, branch_id: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none"
                  >
                    <option value="">{locale === 'ar' ? 'كل الفروع' : 'All Branches'}</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>
                        {locale === 'ar' ? b.name.ar : b.name.en}
                      </option>
                    ))}
                  </select>
                </div>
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
                onClick={createStaff}
                className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                {locale === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}