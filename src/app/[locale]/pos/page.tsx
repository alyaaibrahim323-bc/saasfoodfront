'use client';

import { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, X,
  CheckCircle2, Package,
  Phone, AlertTriangle, Hash,
  RefreshCw, MapPin,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useParams } from 'next/navigation';

// ─── Types ────────────────────────────────────────────────────────────
interface MenuItem { id: number; name: { ar: string; en: string }; price: number; menu_category_id: number; is_available: boolean; image?: string; }
interface Category { id: number; name: { ar: string; en: string }; }
interface CartItem extends MenuItem { quantity: number; }
interface OrderItem { id: number; name: { ar: string; en: string } | string; quantity: number; unit_price: number; total: number; total_price?: number; }
interface Order {
  id: number; order_number: string; type: 'dine_in' | 'takeaway' | 'delivery';
  status: string; payment_status: 'paid' | 'unpaid' | 'refunded';
  payment_method: 'cash' | 'card' | 'instapay' | 'vodafone_cash' | 'online';
  total: number; customer_name: string | null; customer_phone: string | null;
  table_id: number | null; delivery_address: string | null; notes: string | null;
  created_at: string; items: OrderItem[];
}

type PayMethod    = 'cash' | 'card' | 'instapay' | 'vodafone_cash';
type OrderType    = 'dine_in' | 'takeaway' | 'delivery';
type Tab          = 'menu' | 'orders';

const PAYMENT_METHODS = [
  { value: 'cash'          as PayMethod, labelAr: 'كاش',         labelEn: 'Cash',          icon: '💵' },
  { value: 'card'          as PayMethod, labelAr: 'فيزا / كارت', labelEn: 'Card',          icon: '💳' },
  { value: 'instapay'      as PayMethod, labelAr: 'انستاباي',    labelEn: 'InstaPay',      icon: '📱' },
  { value: 'vodafone_cash' as PayMethod, labelAr: 'فودافون كاش', labelEn: 'Vodafone Cash', icon: '📲' },
];

const STATUS_FLOW: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'], confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],   ready: ['delivered'],
  delivered: [],                       cancelled: [],
};
const ACTIVE_STATUSES    = ['pending', 'confirmed', 'preparing', 'ready'];
const NEEDS_MANUAL_CONFIRM = ['card', 'instapay', 'vodafone_cash'];
const NO_MANUAL_CONFIRM    = ['card'];

// ─── Component ────────────────────────────────────────────────────────
export default function POSPage() {
  const params = useParams();
  const locale = (params?.locale as string) ?? 'ar';
  const isRtl  = locale === 'ar';

  const [tab, setTab] = useState<Tab>('menu');

  // ── Menu State ──────────────────────────────────────────────────
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems]           = useState<MenuItem[]>([]);
  const [cart, setCart]             = useState<CartItem[]>([]);
  const [search, setSearch]         = useState('');
  const [activeCat, setActiveCat]   = useState<number | null>(null);
  const [menuLoading, setMenuLoading] = useState(true);
  const [orderType, setOrderType]   = useState<OrderType>('dine_in');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName]   = useState('');
  const [tableId, setTableId]       = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PayMethod>('cash');
  const [isPaid, setIsPaid]         = useState(true);
  const [proofRef, setProofRef]     = useState('');
  const [placing, setPlacing]       = useState(false);
  const [success, setSuccess]       = useState(false);
  const [lastOrder, setLastOrder]   = useState<any>(null);

  // Delivery addresses
  const [addresses, setAddresses]     = useState<any[]>([]);
  const [selectedAddr, setSelectedAddr] = useState<number | 'new' | null>(null);
  const [newAddress, setNewAddress]   = useState('');
  const [lookingUp, setLookingUp]     = useState(false);

  // ── Orders State ─────────────────────────────────────────────────
  const [orders, setOrders]       = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderFilter, setOrderFilter] = useState('active');
  const [expanded, setExpanded]   = useState<number | null>(null);
  const [updating, setUpdating]   = useState<number | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const n = (num: number) => Number(num).toFixed(2);

  // ─── Load Menu ──────────────────────────────────────────────────
  useEffect(() => { loadMenu(); }, []);

  const loadMenu = async () => {
    try {
      const [catRes, itemRes] = await Promise.all([
        api.get('/restaurant/menu/categories'),
        api.get('/restaurant/menu/items'),
      ]);
      const cats = catRes.data.categories ?? catRes.data ?? [];
      const itms = itemRes.data.items ?? itemRes.data ?? [];
      setCategories(cats);
      setItems(itms.filter((i: MenuItem) => i.is_available));
      if (cats.length > 0) setActiveCat(cats[0].id);
    } catch { toast.error(isRtl ? 'فشل تحميل المنيو' : 'Failed to load menu'); }
    finally { setMenuLoading(false); }
  };

  // ─── Load Orders ─────────────────────────────────────────────────
  const loadOrders = useCallback(async (showLoader = false) => {
    if (showLoader) setOrdersLoading(true);
    try {
      let params: any = {};
      if (orderFilter === 'active') params.status = 'pending,confirmed,preparing,ready';
      else if (orderFilter !== 'all') params.status = orderFilter;
      const res  = await api.get('/restaurant/orders', { params });
      const data = res.data.data ?? res.data;
      const arr  = Array.isArray(data) ? data : [];
      setOrders(arr);
      // Count pending for badge
      const pendingRes = await api.get('/restaurant/orders', { params: { status: 'pending' } });
      const pd = pendingRes.data.data ?? pendingRes.data ?? [];
      setPendingCount(Array.isArray(pd) ? pd.length : 0);
    } catch {} finally { setOrdersLoading(false); }
  }, [orderFilter]);

  useEffect(() => {
    loadOrders(true);
    const iv = setInterval(() => loadOrders(), 30_000);
    return () => clearInterval(iv);
  }, [loadOrders]);

  // Switch to orders tab — refresh
  useEffect(() => { if (tab === 'orders') loadOrders(true); }, [tab]);

  // ─── Payment method effects ───────────────────────────────────
  useEffect(() => {
    if (NO_MANUAL_CONFIRM.includes(paymentMethod)) setIsPaid(false);
    else if (paymentMethod === 'cash') setIsPaid(true);
    setProofRef('');
  }, [paymentMethod]);

  // ─── Customer lookup ──────────────────────────────────────────
  useEffect(() => {
    if (orderType !== 'delivery' || customerPhone.length < 8) {
      setAddresses([]); setSelectedAddr(null); return;
    }
    const t = setTimeout(async () => {
      setLookingUp(true);
      try {
        const tenant = JSON.parse(localStorage.getItem('tenant') ?? '{}');
        const res = await api.post('/orders/customer-info', { phone: customerPhone, tenant_slug: tenant.slug });
        if (res.data.exists) {
          setCustomerName(res.data.name ?? '');
          setAddresses(res.data.addresses ?? []);
          const def = res.data.addresses?.[0];
          setSelectedAddr(def ? def.id : 'new');
        } else { setAddresses([]); setSelectedAddr('new'); }
      } catch { setAddresses([]); }
      finally { setLookingUp(false); }
    }, 500);
    return () => clearTimeout(t);
  }, [customerPhone, orderType]);

  // ─── Cart ops ────────────────────────────────────────────────
  const filteredItems = items.filter(item => {
    const matchCat = activeCat ? item.menu_category_id === activeCat : true;
    const matchSearch = search
      ? (item.name.ar ?? '').includes(search) || (item.name.en ?? '').toLowerCase().includes(search.toLowerCase())
      : true;
    return matchCat && matchSearch;
  });

  const addToCart = (item: MenuItem) => setCart(prev => {
    const ex = prev.find(c => c.id === item.id);
    if (ex) return prev.map(c => c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
    return [...prev, { ...item, quantity: 1 }];
  });
  const updateQty = (id: number, d: number) => setCart(prev =>
    prev.map(c => c.id === id ? { ...c, quantity: c.quantity + d } : c).filter(c => c.quantity > 0)
  );
  const clearCart = () => setCart([]);
  const subtotal  = cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const getQty    = (id: number) => cart.find(c => c.id === id)?.quantity ?? 0;

  // ─── Place Order ─────────────────────────────────────────────
  const placeOrder = async () => {
    if (cart.length === 0) return;
    if (orderType === 'delivery') {
      if (!customerPhone) { toast.error(isRtl ? 'رقم مطلوب' : 'Phone required'); return; }
      if (selectedAddr === 'new' && !newAddress.trim()) { toast.error(isRtl ? 'أدخل العنوان' : 'Enter address'); return; }
    }
    if (NEEDS_MANUAL_CONFIRM.includes(paymentMethod) && isPaid && !proofRef.trim()) {
      toast.error(isRtl ? 'أدخل رقم التحويل' : 'Enter transfer reference'); return;
    }
    setPlacing(true);
    try {
      const tenant = JSON.parse(localStorage.getItem('tenant') ?? '{}');
      const deliveryAddress = orderType === 'delivery'
        ? (selectedAddr === 'new' ? newAddress : addresses.find(a => a.id === selectedAddr)?.address)
        : undefined;

      const res = await api.post('/orders', {
        tenant_slug:       tenant.slug,
        order_type:        orderType,
        items:             cart.map(c => ({ menu_item_id: c.id, quantity: c.quantity })),
        customer_phone:    customerPhone || undefined,
        customer_name:     customerName || undefined,
        delivery_address:  deliveryAddress,
        payment_method:    paymentMethod,
        payment_status:    NO_MANUAL_CONFIRM.includes(paymentMethod) ? 'unpaid' : (isPaid ? 'paid' : 'unpaid'),
        notes: proofRef ? `${isRtl ? 'رقم التحويل' : 'Transfer ref'}: ${proofRef}` : undefined,
      });

      setLastOrder(res.data.order);
      setSuccess(true);
      clearCart();
      setCustomerPhone(''); setCustomerName(''); setProofRef('');
      setAddresses([]); setSelectedAddr(null); setNewAddress('');
      loadOrders();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? (isRtl ? 'فشل' : 'Failed'));
    } finally { setPlacing(false); }
  };

  // ─── Order actions ────────────────────────────────────────────
  const updateStatus = async (orderId: number, status: string) => {
    setUpdating(orderId);
    try {
      await api.patch(`/restaurant/orders/${orderId}/status`, { status });
      setOrders(prev => {
        const updated = prev.map(o => o.id === orderId ? { ...o, status } : o);
        if (orderFilter === 'active' && !ACTIVE_STATUSES.includes(status)) {
          return updated.filter(o => o.id !== orderId);
        }
        return updated;
      });
      toast.success(isRtl ? 'تم التحديث' : 'Updated');
    } catch (err: any) { toast.error(err?.response?.data?.message ?? 'Failed'); }
    finally { setUpdating(null); }
  };

  const confirmPayment = async (orderId: number, method?: string) => {
    setUpdating(orderId);
    try {
      await api.patch(`/restaurant/orders/${orderId}/payment`, { payment_status: 'paid', payment_method: method });
      setOrders(prev => prev.map(o =>
        o.id === orderId ? { ...o, payment_status: 'paid', payment_method: (method ?? o.payment_method) as any } : o
      ));
      toast.success(isRtl ? 'تم تأكيد الدفع ✅' : 'Payment confirmed ✅');
    } catch { toast.error('Failed'); }
    finally { setUpdating(null); }
  };

  const getItemName = (name: OrderItem['name']) => {
    if (typeof name === 'string') return name;
    return isRtl ? name.ar : name.en;
  };

  const getTransferRef = (notes: string | null) => {
    if (!notes) return null;
    const m = notes.match(/(?:رقم التحويل|Transfer ref)[:\s]+(.+)/i);
    return m?.[1]?.trim() ?? null;
  };

  const payLabel: Record<string, string> = {
    cash:          isRtl ? 'كاش'         : 'Cash',
    card:          isRtl ? 'فيزا'        : 'Card',
    instapay:      isRtl ? 'انستاباي'   : 'InstaPay',
    vodafone_cash: isRtl ? 'فودافون'    : 'Vodafone',
    online:        isRtl ? 'أونلاين'    : 'Online',
  };
  const payIcon: Record<string, string> = {
    cash: '💵', card: '💳', instapay: '📱', vodafone_cash: '📲', online: '🌐',
  };
  const statusLabel: Record<string, string> = {
    pending: isRtl ? 'انتظار' : 'Pending', confirmed: isRtl ? 'مؤكد' : 'Confirmed',
    preparing: isRtl ? 'قيد التحضير' : 'Preparing', ready: isRtl ? 'جاهز' : 'Ready',
    delivered: isRtl ? 'تم التسليم' : 'Delivered', cancelled: isRtl ? 'ملغي' : 'Cancelled',
  };

  // ─── Success Screen ───────────────────────────────────────────
  if (success && lastOrder) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="bg-white rounded-3xl shadow-xl p-10 text-center max-w-sm w-full mx-4 space-y-6">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10 text-green-500" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">{isRtl ? 'تم الطلب!' : 'Order Placed!'}</h2>
            <p className="text-slate-400 mt-1 font-mono text-lg">{lastOrder.order_number}</p>
          </div>
          <div className="bg-slate-50 rounded-2xl p-4 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">{isRtl ? 'الإجمالي' : 'Total'}</span>
              <span className="font-bold text-orange-500">{n(lastOrder.total)} {isRtl ? 'ج.م' : 'EGP'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{isRtl ? 'الدفع' : 'Payment'}</span>
              <span className="font-medium">{payIcon[lastOrder.payment_method]} {payLabel[lastOrder.payment_method]}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => { setSuccess(false); setTab('orders'); loadOrders(true); }}
              className="border border-slate-200 text-slate-600 py-3 rounded-xl text-sm font-medium hover:bg-slate-50">
              📋 {isRtl ? 'الطلبات' : 'Orders'}
            </button>
            <button onClick={() => setSuccess(false)}
              className="bg-orange-500 text-white py-3 rounded-xl text-sm font-medium hover:bg-orange-600">
              + {isRtl ? 'طلب جديد' : 'New Order'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50 overflow-hidden" dir={isRtl ? 'rtl' : 'ltr'}>

      {/* ── Top Tabs ── */}
      <div className="bg-white border-b border-slate-200 flex items-center px-4 py-2 gap-2 flex-shrink-0">
        <button onClick={() => setTab('menu')}
          className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${
            tab === 'menu' ? 'bg-orange-500 text-white' : 'text-slate-500 hover:bg-slate-100'
          }`}>
          🍽️ {isRtl ? 'المنيو' : 'Menu'}
        </button>
        <button onClick={() => { setTab('orders'); loadOrders(true); }}
          className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all relative ${
            tab === 'orders' ? 'bg-orange-500 text-white' : 'text-slate-500 hover:bg-slate-100'
          }`}>
          📋 {isRtl ? 'الطلبات' : 'Orders'}
          {pendingCount > 0 && (
            <span className="absolute -top-1 -end-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
              {pendingCount}
            </span>
          )}
        </button>
      </div>

      {/* ══════════════════════════════════════════════
          TAB 1: MENU + CART
      ══════════════════════════════════════════════ */}
      {tab === 'menu' && (
        <div className="flex flex-1 overflow-hidden">

          {/* Left: Menu */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Search */}
            <div className="bg-white border-b border-slate-200 px-4 py-2 flex-shrink-0">
              <div className="relative">
                <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate-400" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full ps-10 pe-4 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-orange-400"
                  placeholder={isRtl ? 'بحث...' : 'Search...'} />
              </div>
            </div>

            {/* Categories */}
            <div className="bg-white border-b border-slate-100 px-4 py-2 flex gap-2 overflow-x-auto flex-shrink-0">
              <button onClick={() => setActiveCat(null)}
                className={`whitespace-nowrap flex-shrink-0 px-4 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  !activeCat ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                {isRtl ? 'الكل' : 'All'}
              </button>
              {categories.map(cat => (
                <button key={cat.id} onClick={() => setActiveCat(cat.id)}
                  className={`whitespace-nowrap flex-shrink-0 px-4 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    activeCat === cat.id ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                  {isRtl ? cat.name.ar : cat.name.en}
                </button>
              ))}
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto p-3">
              {menuLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin w-6 h-6 border-4 border-orange-500 border-t-transparent rounded-full" />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                  {filteredItems.map(item => {
                    const qty = getQty(item.id);
                    return (
                      <button key={item.id} onClick={() => addToCart(item)}
                        className={`relative bg-white rounded-2xl border shadow-sm p-3 text-start transition-all hover:shadow-md ${
                          qty > 0 ? 'border-orange-300 ring-1 ring-orange-200' : 'border-slate-100'
                        }`}>
                        {qty > 0 && (
                          <span className="absolute -top-2 -end-2 w-6 h-6 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                            {qty}
                          </span>
                        )}
                        <div className="w-full h-16 bg-slate-100 rounded-xl mb-2 flex items-center justify-center overflow-hidden">
                          {item.image
                            ? <img src={item.image} alt="" className="w-full h-full object-cover rounded-xl" />
                            : <span className="text-2xl">🍽️</span>
                          }
                        </div>
                        <p className="font-medium text-slate-800 text-xs truncate leading-tight">
                          {isRtl ? item.name.ar : item.name.en}
                        </p>
                        <p className="text-orange-500 font-bold text-xs mt-1">{n(item.price)} {isRtl ? 'ج.م' : 'EGP'}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Cart */}
          <div className="w-72 bg-white border-s border-slate-200 flex flex-col flex-shrink-0 overflow-y-auto">

            {/* Cart Header */}
            <div className="p-3 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-orange-500" />
                <span className="font-bold text-slate-800 text-sm">{isRtl ? 'الطلب' : 'Order'}</span>
                {cart.length > 0 && (
                  <span className="bg-orange-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                    {cart.reduce((s, c) => s + c.quantity, 0)}
                  </span>
                )}
              </div>
              {cart.length > 0 && <button onClick={clearCart} className="text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>}
            </div>

            {/* Order Type */}
            <div className="p-2 border-b border-slate-100">
              <div className="grid grid-cols-3 gap-1 bg-slate-100 rounded-xl p-1">
                {(['dine_in', 'takeaway', 'delivery'] as const).map(type => (
                  <button key={type} onClick={() => { setOrderType(type); setAddresses([]); setSelectedAddr(null); }}
                    className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                      orderType === type ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500'
                    }`}>
                    {type === 'dine_in' ? (isRtl ? 'صالة' : 'Dine In') : type === 'takeaway' ? (isRtl ? 'تيك أوي' : 'Takeaway') : (isRtl ? 'دليفري' : 'Delivery')}
                  </button>
                ))}
              </div>
            </div>

            {/* Cart Items */}
            <div className="p-3 space-y-2 border-b border-slate-100">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center py-4 text-center">
                  <ShoppingCart className="w-8 h-8 text-slate-200 mb-2" />
                  <p className="text-slate-400 text-xs">{isRtl ? 'اختر أصناف' : 'Select items'}</p>
                </div>
              ) : cart.map(item => (
                <div key={item.id} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">{isRtl ? item.name.ar : item.name.en}</p>
                    <p className="text-xs text-orange-500 font-bold">{n(item.price * item.quantity)} {isRtl ? 'ج.م' : 'EGP'}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center">
                      {item.quantity === 1 ? <Trash2 className="w-3 h-3 text-red-400" /> : <Minus className="w-3 h-3 text-slate-500" />}
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-slate-800">{item.quantity}</span>
                    <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 rounded-lg bg-orange-500 hover:bg-orange-600 flex items-center justify-center">
                      <Plus className="w-3 h-3 text-white" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Customer / Address */}
            <div className="px-3 pt-2 space-y-2">
              {orderType === 'dine_in' && (
                <input value={tableId} onChange={e => setTableId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-400"
                  placeholder={isRtl ? 'رقم الطاولة' : 'Table number'} />
              )}
              {(orderType === 'delivery' || orderType === 'takeaway') && (
                <>
                  <input value={customerName} onChange={e => setCustomerName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-400"
                    placeholder={isRtl ? 'اسم العميل' : 'Customer name'} />
                  <input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-400"
                    placeholder={isRtl ? `رقم الموبايل${orderType === 'delivery' ? ' *' : ''}` : `Phone${orderType === 'delivery' ? ' *' : ''}`} />
                </>
              )}

              {/* Delivery Addresses */}
              {orderType === 'delivery' && customerPhone.length >= 8 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {lookingUp ? (isRtl ? 'جاري البحث...' : 'Looking up...') : (isRtl ? 'عنوان التوصيل' : 'Delivery address')}
                  </p>
                  {addresses.map((addr: any) => (
                    <button key={addr.id} onClick={() => setSelectedAddr(addr.id)}
                      className={`w-full text-start px-2.5 py-2 rounded-xl text-xs border transition-all ${
                        selectedAddr === addr.id ? 'bg-orange-50 border-orange-400 text-orange-700' : 'bg-white border-slate-200 text-slate-600'
                      }`}>
                      {addr.is_default && <span className="text-orange-500 me-1">★</span>}
                      {addr.address}
                    </button>
                  ))}
                  <button onClick={() => setSelectedAddr('new')}
                    className={`w-full text-start px-2.5 py-2 rounded-xl text-xs border transition-all ${
                      selectedAddr === 'new' ? 'bg-orange-50 border-orange-400 text-orange-700' : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                    + {isRtl ? 'عنوان جديد' : 'New address'}
                  </button>
                  {selectedAddr === 'new' && (
                    <textarea value={newAddress} onChange={e => setNewAddress(e.target.value)} rows={2}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-400 resize-none"
                      placeholder={isRtl ? 'العنوان...' : 'Address...'} />
                  )}
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div className="px-3 pt-2">
              <p className="text-xs text-slate-400 mb-1.5">{isRtl ? 'طريقة الدفع' : 'Payment'}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {PAYMENT_METHODS.map(m => (
                  <button key={m.value} onClick={() => setPaymentMethod(m.value)}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border transition-all ${
                      paymentMethod === m.value ? 'bg-orange-50 border-orange-400 text-orange-600' : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                    <span>{m.icon}</span>
                    <span>{isRtl ? m.labelAr : m.labelEn}</span>
                  </button>
                ))}
              </div>

              {/* Transfer ref */}
              {NEEDS_MANUAL_CONFIRM.includes(paymentMethod) && paymentMethod !== 'card' && (
                <input value={proofRef} onChange={e => setProofRef(e.target.value)}
                  className="mt-2 w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-400"
                  placeholder={isRtl ? 'رقم التحويل' : 'Transfer reference'} />
              )}

              {/* Card warning */}
              {paymentMethod === 'card' && (
                <div className="mt-2 bg-amber-50 border border-amber-200 rounded-xl p-2 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700">
                    {isRtl ? 'الفيزا تظل غير مؤكدة — يتأكد يدوياً من شاشة الطلبات' : 'Card stays unconfirmed until verified in Orders tab'}
                  </p>
                </div>
              )}
            </div>

            {/* Total + Paid Toggle + Submit */}
            <div className="p-3 border-t border-slate-100 mt-auto space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">{isRtl ? 'الإجمالي' : 'Total'}</span>
                <span className="text-lg font-bold text-orange-500">{n(subtotal)} {isRtl ? 'ج.م' : 'EGP'}</span>
              </div>

              {/* Paid toggle — كاش بس */}
              {paymentMethod === 'cash' && (
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs text-slate-600">{isRtl ? 'تم الدفع؟' : 'Paid now?'}</span>
                  <button onClick={() => setIsPaid(!isPaid)}
                    className={`relative rounded-full transition-all ${isPaid ? 'bg-green-500' : 'bg-slate-200'}`}
                    style={{ height: 22, width: 40 }}>
                    <span className="absolute bg-white rounded-full shadow transition-all"
                      style={{ width: 18, height: 18, top: 2, insetInlineStart: isPaid ? 20 : 2 }} />
                  </button>
                </div>
              )}

              <button onClick={placeOrder} disabled={placing || cart.length === 0}
                className="w-full bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
                {placing
                  ? <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  : (isRtl ? 'تأكيد الطلب' : 'Place Order')
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          TAB 2: ORDERS
      ══════════════════════════════════════════════ */}
      {tab === 'orders' && (
        <div className="flex-1 flex flex-col overflow-hidden">

          {/* Orders Filter */}
          <div className="bg-white border-b border-slate-100 px-4 py-2 flex gap-2 overflow-x-auto flex-shrink-0">
            {['active', 'all', 'pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'].map(f => (
              <button key={f} onClick={() => setOrderFilter(f)}
                className={`whitespace-nowrap flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  orderFilter === f ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                {f === 'active' ? (isRtl ? '🔴 النشطة' : '🔴 Active')
                  : f === 'all' ? (isRtl ? 'الكل' : 'All')
                  : statusLabel[f]}
              </button>
            ))}
            <button onClick={() => loadOrders(true)} className="ms-auto flex-shrink-0 p-1.5 text-slate-400 hover:text-orange-500">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Orders List */}
          <div className="flex-1 overflow-y-auto p-3">
            {ordersLoading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin w-6 h-6 border-4 border-orange-500 border-t-transparent rounded-full" />
              </div>
            ) : orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-center">
                <Package className="w-10 h-10 text-slate-200 mb-2" />
                <p className="text-slate-400 text-sm">
                  {orderFilter === 'active' ? (isRtl ? '✅ لا توجد طلبات نشطة' : '✅ No active orders') : (isRtl ? 'لا توجد طلبات' : 'No orders')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {orders.map(order => {
                  const nextStatuses   = STATUS_FLOW[order.status] ?? [];
                  const isUpdating     = updating === order.id;
                  const isExpanded     = expanded === order.id;
                  const transferRef    = getTransferRef(order.notes);
                  const needsPayConfirm = order.payment_status === 'unpaid' && NEEDS_MANUAL_CONFIRM.includes(order.payment_method);

                  return (
                    <div key={order.id} className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${
                      needsPayConfirm && order.status !== 'cancelled' ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-100'
                    }`}>

                      {/* Payment Alert */}
                      {needsPayConfirm && order.status !== 'cancelled' && (
                        <div className="bg-amber-50 border-b border-amber-200 px-3 py-2 flex items-center gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                          <p className="text-xs text-amber-700 font-medium flex-1">
                            {isRtl ? `انتظار تأكيد — ${payLabel[order.payment_method]}` : `Awaiting — ${payLabel[order.payment_method]}`}
                          </p>
                          {transferRef && (
                            <span className="flex items-center gap-1 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-lg font-mono">
                              <Hash className="w-3 h-3" />{transferRef}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="p-3 space-y-2">
                        {/* Header */}
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-bold text-slate-800 text-sm font-mono">{order.order_number}</p>
                            <p className="text-xs text-slate-400">
                              {new Date(order.created_at).toLocaleTimeString(isRtl ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <div className="flex gap-1 flex-wrap justify-end">
                            <span className="text-xs px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600">
                              {order.type === 'dine_in' ? (isRtl ? 'صالة' : 'Dine In') : order.type === 'takeaway' ? (isRtl ? 'تيك أوي' : 'Takeaway') : (isRtl ? 'دليفري' : 'Delivery')}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700">
                              {statusLabel[order.status]}
                            </span>
                          </div>
                        </div>

                        {/* Customer */}
                        {(order.customer_name || order.customer_phone) && (
                          <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2 py-1 flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {order.customer_name && <span className="font-medium">{order.customer_name}</span>}
                            {order.customer_phone && <span className="text-slate-400">{order.customer_phone}</span>}
                          </div>
                        )}

                        {order.delivery_address && (
                          <div className="text-xs text-slate-600 bg-indigo-50 rounded-lg px-2 py-1 flex items-start gap-1.5">
                            <MapPin className="w-3 h-3 text-indigo-400 flex-shrink-0 mt-0.5" />
                            <span>{order.delivery_address}</span>
                          </div>
                        )}

                        {/* Items */}
                        <div className="space-y-0.5">
                          {order.items?.slice(0, 3).map((item, i) => (
                            <div key={i} className="flex justify-between text-xs">
                              <span className="text-slate-700">{getItemName(item.name)}</span>
                              <span className="text-slate-400">×{item.quantity}</span>
                            </div>
                          ))}
                          {(order.items?.length ?? 0) > 3 && (
                            <p className="text-xs text-slate-400">+{order.items.length - 3} {isRtl ? 'أخرى' : 'more'}</p>
                          )}
                        </div>

                        {/* Total + Pay Status */}
                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <span className="font-bold text-orange-500 text-sm">{n(order.total)} {isRtl ? 'ج.م' : 'EGP'}</span>
                          <div className="flex items-center gap-1">
                            <span className="text-xs">{payIcon[order.payment_method]}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-lg ${
                              order.payment_status === 'paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                            }`}>
                              {order.payment_status === 'paid' ? (isRtl ? 'مدفوع ✅' : 'Paid ✅') : (isRtl ? 'غير مدفوع' : 'Unpaid')}
                            </span>
                          </div>
                        </div>

                        {/* Actions — تأكيد الدفع أو إلغاء الطلب بس */}
                        <div className="space-y-1.5">

                          {/* تأكيد الدفع لو unpaid */}
                          {needsPayConfirm && (
                            <div className="space-y-1">
                              <button onClick={() => confirmPayment(order.id, order.payment_method)} disabled={isUpdating}
                                className="w-full py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-1.5">
                                {isUpdating
                                  ? <div className="animate-spin w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                                  : `✅ ${isRtl ? `تأكيد — ${payLabel[order.payment_method]}` : `Confirm — ${payLabel[order.payment_method]}`}`
                                }
                              </button>
                              {order.payment_method !== 'cash' && (
                                <button onClick={() => confirmPayment(order.id, 'cash')} disabled={isUpdating}
                                  className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-medium">
                                  💵 {isRtl ? 'دفع كاش بدلاً' : 'Paid cash instead'}
                                </button>
                              )}
                            </div>
                          )}



                          {/* إلغاء — بس لو الطلب مش cancelled أو delivered */}
                          {!['cancelled', 'delivered'].includes(order.status) && (
                            <button onClick={() => updateStatus(order.id, 'cancelled')} disabled={isUpdating}
                              className="w-full py-1.5 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl text-xs font-medium disabled:opacity-50">
                              {isUpdating ? '...' : (isRtl ? '❌ إلغاء الطلب' : '❌ Cancel Order')}
                            </button>
                          )}

                          {/* Details toggle */}
                          <button onClick={() => setExpanded(isExpanded ? null : order.id)}
                            className="w-full py-1.5 bg-slate-50 text-slate-500 hover:bg-slate-100 rounded-xl text-xs font-medium">
                            {isExpanded ? (isRtl ? 'إخفاء' : 'Hide') : (isRtl ? 'التفاصيل' : 'Details')}
                          </button>
                        </div>

                        {/* Expanded */}
                        {isExpanded && (
                          <div className="border-t border-slate-100 pt-2 space-y-1.5">
                            {order.items?.map((item, i) => (
                              <div key={i} className="flex justify-between text-xs">
                                <span className="text-slate-700">{getItemName(item.name)} × {item.quantity}</span>
                                <span className="text-slate-500">
                                  {Number(item.total ?? item.total_price ?? item.unit_price * item.quantity).toFixed(2)} {isRtl ? 'ج.م' : 'EGP'}
                                </span>
                              </div>
                            ))}
                            <div className="flex justify-between text-xs font-bold border-t pt-1.5">
                              <span>{isRtl ? 'الإجمالي' : 'Total'}</span>
                              <span className="text-orange-500">{n(order.total)} {isRtl ? 'ج.م' : 'EGP'}</span>
                            </div>
                            {transferRef && (
                              <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                                <Hash className="w-3.5 h-3.5 text-amber-500" />
                                <div>
                                  <p className="text-xs text-amber-600 font-medium">{isRtl ? 'رقم التحويل' : 'Transfer Ref'}</p>
                                  <p className="text-xs font-mono text-amber-800">{transferRef}</p>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}