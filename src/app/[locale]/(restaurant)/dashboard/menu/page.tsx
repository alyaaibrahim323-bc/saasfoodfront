'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '@/lib/api';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';

interface Category {
  id: number;
  name: { ar: string; en: string };
  is_active: boolean;
  items_count: number;
}

interface MenuItem {
  id: number;
  name: { ar: string; en: string };
  description: { ar: string; en: string } | null;
  price: number;
  is_available: boolean;
  is_featured: boolean;
  calories: number | null;
  menu_category_id: number;
}

export default function MenuPage() {
  const t = useTranslations('menu');
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCat, setExpandedCat] = useState<number | null>(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedCatId, setSelectedCatId] = useState<number | null>(null);
  const [catForm, setCatForm] = useState({ name_ar: '', name_en: '' });
  const [itemForm, setItemForm] = useState({
    name_ar: '', name_en: '',
    description_ar: '', description_en: '',
    price: '', calories: '',
    is_featured: false,
    menu_category_id: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, itemRes] = await Promise.all([
        api.get('/restaurant/menu/categories'),
        api.get('/restaurant/menu/items'),
      ]);
      setCategories(catRes.data.categories);
      setItems(itemRes.data.items);
    } catch {
      toast.error('Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  const createCategory = async () => {
    try {
      await api.post('/restaurant/menu/categories', {
        name: { ar: catForm.name_ar, en: catForm.name_en },
      });
      toast.success('Category created');
      setShowCatModal(false);
      setCatForm({ name_ar: '', name_en: '' });
      loadData();
    } catch {
      toast.error('Failed to create category');
    }
  };

  const createItem = async () => {
    try {
      await api.post('/restaurant/menu/items', {
        menu_category_id: itemForm.menu_category_id,
        name: { ar: itemForm.name_ar, en: itemForm.name_en },
        description: { ar: itemForm.description_ar, en: itemForm.description_en },
        price: parseFloat(itemForm.price),
        calories: itemForm.calories ? parseInt(itemForm.calories) : null,
        is_featured: itemForm.is_featured,
      });
      toast.success('Item created');
      setShowItemModal(false);
      loadData();
    } catch {
      toast.error('Failed to create item');
    }
  };

  const toggleAvailability = async (itemId: number) => {
    try {
      await api.patch(`/restaurant/menu/items/${itemId}/toggle-availability`);
      loadData();
    } catch {
      toast.error('Failed to update');
    }
  };

  const deleteItem = async (itemId: number) => {
    if (!confirm('Are you sure?')) return;
    try {
      await api.delete(`/restaurant/menu/items/${itemId}`);
      toast.success('Item deleted');
      loadData();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const getCategoryItems = (catId: number) =>
    items.filter(item => item.menu_category_id === catId);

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
        <h1 className="text-2xl font-bold text-slate-800">{t('categories')}</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCatModal(true)}
            className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-sm font-medium transition-all"
          >
            <Plus className="w-4 h-4" />
            {t('addCategory')}
          </button>
          <button
            onClick={() => {
              setItemForm(prev => ({ ...prev, menu_category_id: categories[0]?.id ?? 0 }));
              setShowItemModal(true);
            }}
            className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-all"
          >
            <Plus className="w-4 h-4" />
            {t('addItem')}
          </button>
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-3">
        {categories.map(cat => (
          <div key={cat.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

            {/* Category Header */}
            <div
              className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50"
              onClick={() => setExpandedCat(expandedCat === cat.id ? null : cat.id)}
            >
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-orange-400" />
                <span className="font-semibold text-slate-800">{cat.name.ar}</span>
                <span className="text-xs text-slate-400">({cat.name.en})</span>
                <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                  {getCategoryItems(cat.id).length} صنف
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setItemForm(prev => ({ ...prev, menu_category_id: cat.id }));
                    setShowItemModal(true);
                  }}
                  className="text-xs bg-orange-50 text-orange-600 px-3 py-1 rounded-lg hover:bg-orange-100"
                >
                  + صنف
                </button>
                {expandedCat === cat.id
                  ? <ChevronUp className="w-4 h-4 text-slate-400" />
                  : <ChevronDown className="w-4 h-4 text-slate-400" />
                }
              </div>
            </div>

            {/* Items */}
            {expandedCat === cat.id && (
              <div className="border-t border-slate-100 divide-y divide-slate-50">
                {getCategoryItems(cat.id).length === 0 ? (
                  <p className="text-center text-slate-400 py-6 text-sm">لا توجد أصناف</p>
                ) : (
                  getCategoryItems(cat.id).map(item => (
                    <div key={item.id} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-800 text-sm">{item.name.ar}</span>
                          {item.is_featured && (
                            <span className="text-xs bg-yellow-100 text-yellow-600 px-2 py-0.5 rounded-full">مميز</span>
                          )}
                          {!item.is_available && (
                            <span className="text-xs bg-red-100 text-red-500 px-2 py-0.5 rounded-full">غير متاح</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5">
                          <span className="text-orange-500 font-semibold text-sm">{item.price} ج.م</span>
                          {item.calories && (
                            <span className="text-xs text-slate-400">{item.calories} سعر</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleAvailability(item.id)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          {item.is_available
                            ? <ToggleRight className="w-5 h-5 text-green-500" />
                            : <ToggleLeft className="w-5 h-5" />
                          }
                        </button>
                        <button
                          onClick={() => deleteItem(item.id)}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

          </div>
        ))}
      </div>

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">{t('addCategory')}</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-600 mb-1 block">الاسم بالعربي</label>
                <input
                  value={catForm.name_ar}
                  onChange={e => setCatForm(prev => ({ ...prev, name_ar: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="مثال: المشويات"
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">الاسم بالإنجليزي</label>
                <input
                  value={catForm.name_en}
                  onChange={e => setCatForm(prev => ({ ...prev, name_en: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="Example: Grills"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowCatModal(false)}
                className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm"
              >
                إلغاء
              </button>
              <button
                onClick={createCategory}
                className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                إضافة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-slate-800 mb-4">{t('addItem')}</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-600 mb-1 block">القسم</label>
                <select
                  value={itemForm.menu_category_id}
                  onChange={e => setItemForm(prev => ({ ...prev, menu_category_id: parseInt(e.target.value) }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                >
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name.ar}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">الاسم بالعربي</label>
                <input
                  value={itemForm.name_ar}
                  onChange={e => setItemForm(prev => ({ ...prev, name_ar: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="مثال: برجر كلاسيك"
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">الاسم بالإنجليزي</label>
                <input
                  value={itemForm.name_en}
                  onChange={e => setItemForm(prev => ({ ...prev, name_en: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  placeholder="Example: Classic Burger"
                />
              </div>
              <div>
                <label className="text-sm text-slate-600 mb-1 block">الوصف بالعربي</label>
                <textarea
                  value={itemForm.description_ar}
                  onChange={e => setItemForm(prev => ({ ...prev, description_ar: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  rows={2}
                  placeholder="وصف الصنف..."
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">{t('price')}</label>
                  <input
                    type="number"
                    value={itemForm.price}
                    onChange={e => setItemForm(prev => ({ ...prev, price: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-600 mb-1 block">السعرات</label>
                  <input
                    type="number"
                    value={itemForm.calories}
                    onChange={e => setItemForm(prev => ({ ...prev, calories: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="featured"
                  checked={itemForm.is_featured}
                  onChange={e => setItemForm(prev => ({ ...prev, is_featured: e.target.checked }))}
                  className="w-4 h-4 accent-orange-500"
                />
                <label htmlFor="featured" className="text-sm text-slate-600">{t('featured')}</label>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowItemModal(false)}
                className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm"
              >
                إلغاء
              </button>
              <button
                onClick={createItem}
                className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl text-sm font-medium"
              >
                إضافة
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}