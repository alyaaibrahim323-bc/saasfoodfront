'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Plus, Pencil, Trash2, Loader, X } from 'lucide-react';
import toast from 'react-hot-toast';

interface StaffMember {
  id: number;
  name: string;
  email: string;
  role: 'manager' | 'cashier' | 'chef';
  branch: { id: number; name: string } | null;
  is_active: boolean;
}

const ROLES = [
  { value: 'manager', label_ar: 'مدير', label_en: 'Manager', color: 'bg-blue-100 text-blue-700' },
  { value: 'cashier', label_ar: 'كاشير', label_en: 'Cashier', color: 'bg-green-100 text-green-700' },
  { value: 'chef',    label_ar: 'شيف',   label_en: 'Chef',    color: 'bg-orange-100 text-orange-700' },
];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  manager: ['orders', 'menu (view)', 'reports', 'crm', 'kds', 'pos'],
  cashier: ['orders', 'pos'],
  chef:    ['kds only'],
};

export default function StaffPage() {
  const locale = useLocale();
  const isRtl  = locale === 'ar';

  const [staff, setStaff]       = useState<StaffMember[]>([]);
  const [loading, setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]   = useState<StaffMember | null>(null);
  const [saving, setSaving]     = useState(false);

  const [form, setForm] = useState({
    name: '', email: '', password: '',
    role: 'cashier' as 'manager' | 'cashier' | 'chef',
    is_active: true,
  });

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const res = await api.get('/restaurant/staff');
      setStaff(res.data.staff);
    } catch {} finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', email: '', password: '', role: 'cashier', is_active: true });
    setShowModal(true);
  };

  const openEdit = (member: StaffMember) => {
    setEditing(member);
    setForm({ name: member.name, email: member.email, password: '', role: member.role, is_active: member.is_active });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.email) return toast.error(isRtl ? 'الاسم والإيميل مطلوبين' : 'Name and email required');
    if (!editing && !form.password) return toast.error(isRtl ? 'كلمة المرور مطلوبة' : 'Password required');

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/restaurant/staff/${editing.id}`, form);
        toast.success(isRtl ? 'تم التعديل' : 'Updated successfully');
      } else {
        await api.post('/restaurant/staff', form);
        toast.success(isRtl ? 'تم الإضافة' : 'Added successfully');
      }
      setShowModal(false);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'حدث خطأ' : 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member: StaffMember) => {
    if (!confirm(isRtl ? `هل تريد حذف ${member.name}؟` : `Delete ${member.name}?`)) return;
    try {
      await api.delete(`/restaurant/staff/${member.id}`);
      toast.success(isRtl ? 'تم الحذف' : 'Deleted');
      load();
    } catch {
      toast.error(isRtl ? 'حدث خطأ' : 'Error');
    }
  };

  const getRoleLabel = (role: string) => {
    const r = ROLES.find(x => x.value === role);
    return isRtl ? r?.label_ar : r?.label_en;
  };

  const getRoleColor = (role: string) => ROLES.find(x => x.value === role)?.color ?? '';

  const inputClass = "w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400";
  const labelClass = "text-sm text-slate-600 mb-1 block";

  return (
    <div className="p-6 max-w-4xl mx-auto" dir={isRtl ? 'rtl' : 'ltr'}>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{isRtl ? 'إدارة الموظفين' : 'Staff Management'}</h1>
          <p className="text-slate-400 text-sm mt-1">
            {isRtl ? 'أضف موظفين وحدد صلاحياتهم' : 'Add staff and set their permissions'}
          </p>
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium">
          <Plus className="w-4 h-4" />
          {isRtl ? 'إضافة موظف' : 'Add Staff'}
        </button>
      </div>

      {/* Permissions Guide */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 mb-6">
        <h2 className="font-bold text-slate-800 text-sm mb-3">{isRtl ? 'صلاحيات كل دور' : 'Role Permissions'}</h2>
        <div className="grid grid-cols-3 gap-3">
          {ROLES.map(role => (
            <div key={role.value} className="space-y-1">
              <span className={`text-xs font-bold px-2 py-1 rounded-full ${role.color}`}>
                {isRtl ? role.label_ar : role.label_en}
              </span>
              <ul className="text-xs text-slate-500 space-y-0.5 mt-2">
                {ROLE_PERMISSIONS[role.value].map(p => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Staff List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader className="w-6 h-6 animate-spin text-orange-500" />
        </div>
      ) : staff.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
          <p className="text-slate-400">{isRtl ? 'لا يوجد موظفين بعد' : 'No staff members yet'}</p>
          <button onClick={openAdd} className="mt-4 text-orange-500 text-sm font-medium">
            {isRtl ? 'أضف أول موظف' : 'Add your first staff member'}
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {[
                  isRtl ? 'الاسم' : 'Name',
                  isRtl ? 'الإيميل' : 'Email',
                  isRtl ? 'الدور' : 'Role',
                  isRtl ? 'الحالة' : 'Status',
                  '',
                ].map((h, i) => (
                  <th key={i} className="text-start px-4 py-3 text-xs font-semibold text-slate-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {staff.map(member => (
                <tr key={member.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800 text-sm">{member.name}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-sm">{member.email}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-1 rounded-full ${getRoleColor(member.role)}`}>
                      {getRoleLabel(member.role)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                      member.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {member.is_active ? (isRtl ? 'نشط' : 'Active') : (isRtl ? 'موقوف' : 'Inactive')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button onClick={() => openEdit(member)}
                        className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(member)}
                        className="p-1.5 hover:bg-red-50 rounded-lg text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-800">
                {editing
                  ? (isRtl ? 'تعديل موظف' : 'Edit Staff')
                  : (isRtl ? 'إضافة موظف' : 'Add Staff')
                }
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className={labelClass}>{isRtl ? 'الاسم' : 'Name'} *</label>
                <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  className={inputClass} placeholder={isRtl ? 'اسم الموظف' : 'Staff name'} />
              </div>

              <div>
                <label className={labelClass}>{isRtl ? 'الإيميل' : 'Email'} *</label>
                <input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  className={inputClass} type="email" placeholder="email@example.com" dir="ltr" />
              </div>

              <div>
                <label className={labelClass}>
                  {isRtl ? 'كلمة المرور' : 'Password'}
                  {editing ? (isRtl ? ' (اتركها فارغة للإبقاء عليها)' : ' (leave blank to keep)') : ' *'}
                </label>
                <input value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  className={inputClass} type="password" placeholder="••••••••" dir="ltr" />
              </div>

              <div>
                <label className={labelClass}>{isRtl ? 'الدور' : 'Role'} *</label>
                <select value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value as any }))}
                  className={inputClass}>
                  {ROLES.map(r => (
                    <option key={r.value} value={r.value}>
                      {isRtl ? r.label_ar : r.label_en}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400 mt-1">
                  {isRtl ? 'الصلاحيات: ' : 'Access: '}
                  {ROLE_PERMISSIONS[form.role].join(', ')}
                </p>
              </div>

              {editing && (
                <div className="flex items-center gap-3">
                  <div
                    onClick={() => setForm(p => ({ ...p, is_active: !p.is_active }))}
                    className={`w-12 h-6 rounded-full transition-all cursor-pointer ${form.is_active ? 'bg-orange-500' : 'bg-slate-200'}`}>
                    <div className={`w-5 h-5 bg-white rounded-full shadow-sm transition-all mt-0.5 ${form.is_active ? 'ms-6' : 'ms-0.5'}`} />
                  </div>
                  <span className="text-sm text-slate-600">
                    {form.is_active ? (isRtl ? 'نشط' : 'Active') : (isRtl ? 'موقوف' : 'Inactive')}
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 text-sm">
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button onClick={handleSave} disabled={saving}
                className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2">
                {saving
                  ? <><Loader className="w-4 h-4 animate-spin" /> {isRtl ? 'جاري الحفظ...' : 'Saving...'}</>
                  : (isRtl ? 'حفظ' : 'Save')
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}