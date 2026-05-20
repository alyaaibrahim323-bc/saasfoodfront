'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Plus, RefreshCw, Trash2, QrCode } from 'lucide-react';
import toast from 'react-hot-toast';

interface Table {
  id: number;
  name: { ar: string; en: string };
  qr_token: string;
  capacity: number;
  is_active: boolean;
  branch: { name: { ar: string; en: string } };
}

interface Branch {
  id: number;
  name: { ar: string; en: string };
}

export default function TablesPage() {
  const locale = useLocale();
  const [tables, setTables]   = useState<Table[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name_ar: '', name_en: '',
    branch_id: 0,
    capacity: 4,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [tablesRes, branchesRes] = await Promise.all([
        api.get('/restaurant/tables'),
        api.get('/restaurant/branches'),
      ]);
      setTables(tablesRes.data.tables);
      setBranches(branchesRes.data.branches);
      if (branchesRes.data.branches.length > 0) {
        setForm(prev => ({ ...prev, branch_id: branchesRes.data.branches[0].id }));
      }
    } catch {
      toast.error('Failed to load tables');
    } finally {
      setLoading(false);
    }
  };

  const createTable = async () => {
    try {
      await api.post('/restaurant/tables', {
        name:      { ar: form.name_ar, en: form.name_en },
        branch_id: form.branch_id,
        capacity:  form.capacity,
      });
      toast.success(locale === 'ar' ? 'تم إضافة الطاولة' : 'Table added');
      setShowModal(false);
      setForm({ name_ar: '', name_en: '', branch_id: branches[0]?.id ?? 0, capacity: 4 });
      loadData();
    } catch {
      toast.error('Failed to create table');
    }
  };

  const regenerateQR = async (tableId: number) => {
    try {
      await api.patch(`/restaurant/tables/${tableId}/regenerate-qr`);
      toast.success(locale === 'ar' ? 'تم تجديد الـ QR' : 'QR regenerated');
      loadData();
    } catch {
      toast.error('Failed to regenerate QR');
    }
  };

  const deleteTable = async (tableId: number) => {
    if (!confirm(locale === 'ar' ? 'هل أنت متأكد؟' : 'Are you sure?')) return;
    try {
      await api.delete(`/restaurant/tables/${tableId}`);
      toast.success(locale === 'ar' ? 'تم حذف الطاولة' : 'Table deleted');
      loadData();
    } catch {
      toast.error('Failed to delete table');
    }
  };

  const getQRUrl = (token: string) => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
    return `${appUrl}/${locale}/menu/table/${token}`;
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
          {locale === 'ar' ? 'الطاولات' : 'Tables'}
        </h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          {locale === 'ar' ? 'إضافة طاولة' : 'Add Table'}
        </button>
      </div>

      {/* Tables Grid */}
      {tables.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
          <QrCode className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-400">
            {locale === 'ar' ? 'لا توجد طاولات' : 'No tables yet'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tables.map(table => (
            <div key={table.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">

              {/* Table Info */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-800">
                    {locale === 'ar' ? table.name.ar : table.name.en}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {locale === 'ar' ? `سعة ${table.capacity} أشخاص` : `Capacity: ${table.capacity}`}
                  </p>
                </div>
                <div className={`w-3 h-3 rounded-full ${table.is_active ? 'bg-green-400' : 'bg-red-400'}`} />
              </div>

              {/* QR Token */}
              <div className="bg-slate-50 rounded-xl p-3">
                <div className="flex items-center justify-center mb-2">
                  <QrCode className="w-16 h-16 text-slate-400" />
                </div>
                <p className="text-xs text-slate-400 text-center truncate">{table.qr_token}</p>
              </div>

              {/* QR URL */}
              <div className="bg-orange-50 rounded-xl p-2">
                <p className="text-xs text-orange-600 truncate text-center">
                  {getQRUrl(table.qr_token)}
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  onClick={() => regenerateQR(table.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 py-2 rounded-xl text-xs font-medium transition-all"
                >
                  <RefreshCw className="w-3 h-3" />
                  {locale === 'ar' ? 'تجديد QR' : 'Regen QR'}
                </button>
                <button
                  onClick={() => deleteTable(table.id)}
                  className="flex items-center justify-center w-9 h-9 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">
              {locale === 'ar' ? 'إضافة طاولة' : 'Add Table'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'الاسم بالعربي' : 'Name in Arabic'}
                </label>
                <input
                  value={form.name_ar}
                  onChange={e => setForm(prev => ({ ...prev, name_ar: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="طاولة 1"
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'الاسم بالإنجليزي' : 'Name in English'}
                </label>
                <input
                  value={form.name_en}
                  onChange={e => setForm(prev => ({ ...prev, name_en: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="Table 1"
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'الفرع' : 'Branch'}
                </label>
                <select
                  value={form.branch_id}
                  onChange={e => setForm(prev => ({ ...prev, branch_id: parseInt(e.target.value) }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>
                      {locale === 'ar' ? b.name.ar : b.name.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'السعة' : 'Capacity'}
                </label>
                <input
                  type="number"
                  value={form.capacity}
                  onChange={e => setForm(prev => ({ ...prev, capacity: parseInt(e.target.value) }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  min={1}
                  max={20}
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
                onClick={createTable}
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