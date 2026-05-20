'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { ShoppingCart, Search, Globe } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Restaurant {
  id: number;
  name: string;
  slug: string;
  primary_color: string;
  currency_symbol: string;
  tax_rate: number;
  tax_type: string;
  default_language: string;
  logo: string | null;
}

interface Category {
  id: number;
  name: { ar: string; en: string };
  items: MenuItem[];
}

interface MenuItem {
  id: number;
  name: { ar: string; en: string };
  description: { ar: string; en: string } | null;
  price: number;
  calories: number | null;
  is_featured: boolean;
  addon_groups: AddonGroup[];
}

interface AddonGroup {
  id: number;
  name: { ar: string; en: string };
  is_required: boolean;
  is_multiple: boolean;
  addons: Addon[];
}

interface Addon {
  id: number;
  name: { ar: string; en: string };
  price: number;
}

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  selectedAddons: Addon[];
  notes: string;
}

export default function MenuPage() {
  const locale     = useLocale();
  const params     = useParams();
  const router     = useRouter();
  const searchParams = useSearchParams();
  const slug       = params.slug as string;
  const tableToken = searchParams.get('table');

  const [restaurant, setRestaurant]   = useState<Restaurant | null>(null);
  const [categories, setCategories]   = useState<Category[]>([]);
  const [featured, setFeatured]       = useState<MenuItem[]>([]);
  const [cart, setCart]               = useState<CartItem[]>([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [activeCat, setActiveCat]     = useState<number | null>(null);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<Addon[]>([]);
  const [itemNotes, setItemNotes]     = useState('');

  useEffect(() => { loadMenu(); }, [slug]);

  const loadMenu = async () => {
    try {
      const res = await api.get(`/menu/${slug}`);
      setRestaurant(res.data.restaurant);
      setCategories(res.data.categories ?? []);
      setFeatured(res.data.featured ?? []);
      if (res.data.categories?.length > 0) {
        setActiveCat(res.data.categories[0].id);
      }
    } catch {
      // Restaurant not found
    } finally {
      setLoading(false);
    }
  };

  const getName = (name: { ar: string; en: string } | null) => {
    if (!name) return '';
    return locale === 'ar' ? name.ar : name.en;
  };

  const addToCart = (item: MenuItem) => {
    const existing = cart.findIndex(c => c.menuItem.id === item.id);
    if (existing >= 0) {
      setCart(prev => prev.map((c, i) =>
        i === existing ? { ...c, quantity: c.quantity + 1 } : c
      ));
    } else {
      setCart(prev => [...prev, {
        menuItem: item,
        quantity: 1,
        selectedAddons: [],
        notes: '',
      }]);
    }
  };

  const openItem = (item: MenuItem) => {
    if (item.addon_groups?.length > 0) {
      setSelectedItem(item);
      setSelectedAddons([]);
      setItemNotes('');
    } else {
      addToCart(item);
    }
  };

  const confirmAddToCart = () => {
    if (!selectedItem) return;
    const existing = cart.findIndex(c => c.menuItem.id === selectedItem.id);
    if (existing >= 0) {
      setCart(prev => prev.map((c, i) =>
        i === existing ? { ...c, quantity: c.quantity + 1, selectedAddons } : c
      ));
    } else {
      setCart(prev => [...prev, {
        menuItem: selectedItem,
        quantity: 1,
        selectedAddons,
        notes: itemNotes,
      }]);
    }
    setSelectedItem(null);
  };

  const toggleAddon = (addon: Addon) => {
    setSelectedAddons(prev =>
      prev.find(a => a.id === addon.id)
        ? prev.filter(a => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  const totalItems  = cart.reduce((sum, c) => sum + c.quantity, 0);
  const totalPrice  = cart.reduce((sum, c) =>
    sum + (c.menuItem.price + c.selectedAddons.reduce((s, a) => s + a.price, 0)) * c.quantity, 0
  );

  const filteredCategories = categories
    .map(cat => ({
      ...cat,
      items: cat.items.filter(item =>
        !search ||
        item.name.ar.includes(search) ||
        item.name.en.toLowerCase().includes(search.toLowerCase())
      ),
    }))
    .filter(cat => (!activeCat || cat.id === activeCat) && cat.items.length > 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-slate-500">Restaurant not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" dir={locale === 'ar' ? 'rtl' : 'ltr'}>

      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                style={{ backgroundColor: restaurant.primary_color }}
              >
                {restaurant.name.charAt(0)}
              </div>
              <h1 className="font-bold text-slate-800">{restaurant.name}</h1>
            </div>
            <div className="flex items-center gap-2">
              
               <a  href={`/${locale === 'ar' ? 'en' : 'ar'}/menu/${slug}${tableToken ? `?table=${tableToken}` : ''}`}
                className="flex items-center gap-1 text-slate-500 hover:text-slate-700 text-sm"
              >
                <Globe className="w-4 h-4" />
                {locale === 'ar' ? 'EN' : 'ع'}
              </a>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-orange-400"
              placeholder={locale === 'ar' ? 'ابحث عن صنف...' : 'Search items...'}
            />
          </div>
        </div>

        {/* Categories */}
        <div className="max-w-2xl mx-auto px-4 pb-3">
          <div className="flex gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveCat(null)}
              className={`whitespace-nowrap flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                !activeCat
                  ? 'text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
              style={!activeCat ? { backgroundColor: restaurant.primary_color } : {}}
            >
              {locale === 'ar' ? 'الكل' : 'All'}
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCat(cat.id)}
                className={`whitespace-nowrap flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                  activeCat === cat.id
                    ? 'text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
                style={activeCat === cat.id ? { backgroundColor: restaurant.primary_color } : {}}
              >
                {getName(cat.name)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 py-6 pb-32 space-y-6">

        {/* Featured */}
        {!search && !activeCat && featured.length > 0 && (
          <div>
            <h2 className="font-bold text-slate-800 mb-3">
              {locale === 'ar' ? '⭐ الأكثر مبيعاً' : '⭐ Bestsellers'}
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {featured.map(item => (
                <button
                  key={item.id}
                  onClick={() => openItem(item)}
                  className="flex-shrink-0 w-40 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden text-start"
                >
                  <div className="h-24 bg-slate-100 flex items-center justify-center">
                    <span className="text-3xl">🍽️</span>
                  </div>
                  <div className="p-3">
                    <p className="font-medium text-slate-800 text-sm truncate">{getName(item.name)}</p>
                    <p className="text-sm font-bold mt-1" style={{ color: restaurant.primary_color }}>
                      {item.price} {restaurant.currency_symbol}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Categories & Items */}
        {filteredCategories.map(cat => (
          <div key={cat.id}>
            <h2 className="font-bold text-slate-800 mb-3">{getName(cat.name)}</h2>
            <div className="space-y-3">
              {cat.items.map(item => (
                <button
                  key={item.id}
                  onClick={() => openItem(item)}
                  className="w-full bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-4 text-start hover:border-orange-200 transition-all"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-800">{getName(item.name)}</p>
                    {item.description && (
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {getName(item.description)}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="font-bold" style={{ color: restaurant.primary_color }}>
                        {item.price} {restaurant.currency_symbol}
                      </span>
                      {item.calories && (
                        <span className="text-xs text-slate-400">{item.calories} kcal</span>
                      )}
                    </div>
                  </div>
                  <div className="w-20 h-20 bg-slate-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-3xl">🍽️</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Cart Button */}
      {cart.length > 0 && (
        <div className="fixed bottom-6 inset-x-0 px-4 z-20">
          <div className="max-w-2xl mx-auto">
            <button
              onClick={() => router.push(`/${locale}/menu/${slug}/order${tableToken ? `?table=${tableToken}` : ''}`)}
              className="w-full text-white py-4 rounded-2xl font-bold shadow-lg flex items-center justify-between px-6"
              style={{ backgroundColor: restaurant.primary_color }}
            >
              <span className="bg-white/20 rounded-xl px-2 py-0.5 text-sm">{totalItems}</span>
              <span>{locale === 'ar' ? 'عرض الطلب' : 'View Order'}</span>
              <span>{totalPrice.toFixed(2)} {restaurant.currency_symbol}</span>
            </button>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center">
          <div className="bg-white rounded-t-3xl w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="p-6 space-y-4">
              <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto" />

              <div>
                <h2 className="text-xl font-bold text-slate-800">{getName(selectedItem.name)}</h2>
                {selectedItem.description && (
                  <p className="text-slate-500 text-sm mt-1">{getName(selectedItem.description)}</p>
                )}
                <p className="font-bold text-lg mt-2" style={{ color: restaurant?.primary_color }}>
                  {selectedItem.price} {restaurant?.currency_symbol}
                </p>
              </div>

              {/* Addon Groups */}
              {selectedItem.addon_groups?.map(group => (
                <div key={group.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-slate-800">{getName(group.name)}</h3>
                    {group.is_required && (
                      <span className="text-xs bg-red-100 text-red-500 px-2 py-0.5 rounded-full">
                        {locale === 'ar' ? 'مطلوب' : 'Required'}
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {group.addons.map(addon => (
                      <button
                        key={addon.id}
                        onClick={() => toggleAddon(addon)}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                          selectedAddons.find(a => a.id === addon.id)
                            ? 'border-orange-400 bg-orange-50'
                            : 'border-slate-200'
                        }`}
                      >
                        <span className="text-sm text-slate-700">{getName(addon.name)}</span>
                        {addon.price > 0 && (
                          <span className="text-sm font-medium text-orange-500">
                            +{addon.price} {restaurant?.currency_symbol}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {/* Notes */}
              <div>
                <label className="text-sm text-slate-600 mb-1 block">
                  {locale === 'ar' ? 'ملاحظات (اختياري)' : 'Notes (optional)'}
                </label>
                <textarea
                  value={itemNotes}
                  onChange={e => setItemNotes(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
                  rows={2}
                  placeholder={locale === 'ar' ? 'مثال: بدون بصل...' : 'e.g. No onions...'}
                />
              </div>

              <button
                onClick={confirmAddToCart}
                className="w-full text-white py-3.5 rounded-2xl font-bold"
                style={{ backgroundColor: restaurant?.primary_color }}
              >
                {locale === 'ar' ? 'إضافة للطلب' : 'Add to Order'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}