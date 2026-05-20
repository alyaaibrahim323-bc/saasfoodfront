'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Search, Plus, Minus, Trash2, ShoppingCart, X } from 'lucide-react';
import toast from 'react-hot-toast';

interface MenuItem {
  id: number;
  name: { ar: string; en: string };
  price: number;
  menu_category_id: number;
}

interface Category {
  id: number;
  name: { ar: string; en: string };
}

interface CartItem {
  id: number;
  name: { ar: string; en: string };
  price: number;
  quantity: number;
}

export default function POSPage() {
  const locale = useLocale();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems]           = useState<MenuItem[]>([]);
  const [cart, setCart]             = useState<CartItem[]>([]);
  const [search, setSearch]         = useState('');
  const [activeCat, setActiveCat]   = useState<number | null>(null);
  const [loading, setLoading]       = useState(true);
  const [orderType, setOrderType]   = useState<'dine_in' | 'takeaway' | 'delivery'>('dine_in');
  const [customerPhone, setCustomerPhone] = useState('');
  const [placing, setPlacing]       = useState(false);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [catRes, itemRes] = await Promise.all([
        api.get('/restaurant/menu/categories'),
        api.get('/restaurant/menu/items'),
      ]);
      setCategories(catRes.data.categories ?? []);
      setItems(itemRes.data.items ?? []);
      if (catRes.data.categories?.length > 0) {
        setActiveCat(catRes.data.categories[0].id);
      }
    } catch {
      toast.error('Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = items.filter(item => {
    const matchCat    = activeCat ? item.menu_category_id === activeCat : true;
    const matchSearch = search
      ? item.name.ar.includes(search) || item.name.en.toLowerCase().includes(search.toLowerCase())
      : true;
    return matchCat && matchSearch;
  });

  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const exists = prev.find(c => c.id === item.id);
      if (exists) {
        return prev.map(c => c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, quantity: 1 }];
    });
  };

  const updateQty = (id: number, delta: number) => {
    setCart(prev => prev
      .map(c => c.id === id ? { ...c, quantity: c.quantity + delta } : c)
      .filter(c => c.quantity > 0)
    );
  };

  const clearCart = () => setCart([]);

  const subtotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  const placeOrder = async (paymentMethod: 'cash' | 'card') => {
    if (cart.length === 0) {
      toast.error(locale === 'ar' ? 'السلة فارغة' : 'Cart is empty');
      return;
    }

    setPlacing(true);
    try {
      const tenant = JSON.parse(localStorage.getItem('tenant') ?? '{}');

      await api.post('/orders', {
        tenant_slug:    tenant.slug,
        branch_id:      JSON.parse(localStorage.getItem('user') ?? '{}').branch_id ?? 1,
        type:           orderType,
        items:          cart.map(c => ({ menu_item_id: c.id, quantity: c.quantity })),
        customer_phone: customerPhone || undefined,
        payment_method: paymentMethod,
      }, {
        headers: { 'X-Tenant-ID': tenant.slug }
      });

      toast.success(locale === 'ar' ? 'تم إرسال الطلب' : 'Order placed!');
      clearCart();
      setCustomerPhone('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed');
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">

      {/* Left: Menu */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Search */}
        <div className="p-4 bg-white border-b border-slate-200">
          <div className="flex items-center gap-3">
            <a href={`/${locale}/dashboard`} className="text-slate-500 hover:text-slate-700 text-sm">
              ← {locale === 'ar' ? 'الداشبورد' : 'Dashboard'}
            </a>
            <div className="relative flex-1">
              <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full ps-10 pe-4 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-orange-400"
                placeholder={locale === 'ar' ? 'بحث سريع...' : 'Quick search...'}
              />
            </div>
          </div>
        </div>

        {/* Categories */}
        <div className="flex gap-2 p-4 overflow-x-auto bg-white border-b border-slate-100">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`whitespace-nowrap flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeCat === cat.id
                  ? 'bg-orange-500 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {locale === 'ar' ? cat.name.ar : cat.name.en}
            </button>
          ))}
        </div>

        {/* Items Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredItems.map(item => (
              <button
                key={item.id}
                onClick={() => addToCart(item)}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 text-start hover:border-orange-300 hover:shadow-md transition-all group"
              >
                <div className="w-full h-24 bg-slate-100 rounded-xl mb-3 flex items-center justify-center group-hover:bg-orange-50 transition-all">
                  <span className="text-3xl">🍽️</span>
                </div>
                <p className="font-medium text-slate-800 text-sm truncate">
                  {locale === 'ar' ? item.name.ar : item.name.en}
                </p>
                <p className="text-orange-500 font-bold text-sm mt-1">
                  {item.price} {locale === 'ar' ? 'ج.م' : 'EGP'}
                </p>
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Right: Cart */}
      <div className="w-80 bg-white border-s border-slate-200 flex flex-col">

        {/* Cart Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-orange-500" />
            <h2 className="font-bold text-slate-800">
              {locale === 'ar' ? 'الطلب' : 'Order'}
            </h2>
            {cart.length > 0 && (
              <span className="bg-orange-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                {cart.length}
              </span>
            )}
          </div>
          {cart.length > 0 && (
            <button onClick={clearCart} className="text-red-400 hover:text-red-600">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Order Type */}
        <div className="p-3 border-b border-slate-100">
          <div className="grid grid-cols-3 gap-1 bg-slate-100 rounded-xl p-1">
            {(['dine_in', 'takeaway', 'delivery'] as const).map(type => (
              <button
                key={type}
                onClick={() => setOrderType(type)}
                className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                  orderType === type
                    ? 'bg-white text-orange-600 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {type === 'dine_in'
                  ? (locale === 'ar' ? 'صالة' : 'Dine In')
                  : type === 'takeaway'
                    ? (locale === 'ar' ? 'تيك أوي' : 'Takeaway')
                    : (locale === 'ar' ? 'دليفري' : 'Delivery')
                }
              </button>
            ))}
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <ShoppingCart className="w-12 h-12 text-slate-200 mb-3" />
              <p className="text-slate-400 text-sm">
                {locale === 'ar' ? 'اضغط لإضافة صنف' : 'Click to add items'}
              </p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {locale === 'ar' ? item.name.ar : item.name.en}
                  </p>
                  <p className="text-xs text-orange-500">
                    {(item.price * item.quantity).toFixed(2)} {locale === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateQty(item.id, -1)}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                  >
                    {item.quantity === 1 ? <Trash2 className="w-3 h-3 text-red-400" /> : <Minus className="w-3 h-3" />}
                  </button>
                  <span className="w-6 text-center text-sm font-medium">{item.quantity}</span>
                  <button
                    onClick={() => updateQty(item.id, 1)}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Customer Phone */}
        <div className="px-4 pb-2">
          <input
            value={customerPhone}
            onChange={e => setCustomerPhone(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-orange-400"
            placeholder={locale === 'ar' ? 'رقم العميل (اختياري)' : 'Customer phone (optional)'}
          />
        </div>

        {/* Total & Payment */}
        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 text-sm">
              {locale === 'ar' ? 'الإجمالي' : 'Total'}
            </span>
            <span className="text-xl font-bold text-orange-500">
              {subtotal.toFixed(2)} {locale === 'ar' ? 'ج.م' : 'EGP'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => placeOrder('cash')}
              disabled={placing || cart.length === 0}
              className="bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-medium"
            >
              {locale === 'ar' ? '💵 كاش' : '💵 Cash'}
            </button>
            <button
              onClick={() => placeOrder('card')}
              disabled={placing || cart.length === 0}
              className="bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-medium"
            >
              {locale === 'ar' ? '💳 بطاقة' : '💳 Card'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}