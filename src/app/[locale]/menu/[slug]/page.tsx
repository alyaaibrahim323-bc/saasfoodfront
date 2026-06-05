'use client';

import { useEffect, useState, useRef } from 'react';
import { useLocale } from 'next-intl';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Search, Plus, Minus, X, Phone, ShoppingCart, MapPin } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';

interface Restaurant {
  id: number;
  name: string;
  slug: string;
  primary_color: string;
  currency_symbol: string;
  tax_rate: number;
  tax_type: string;
  service_fee_rate: number;
  service_fee_on_dine_in_only: boolean;
  default_language: string;
  logo: string | null;
  cover_image: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  social_links: Record<string, string> | null;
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
  image: string | null;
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

export default function MenuPage() {
  const locale       = useLocale();
  const params       = useParams();
  const router       = useRouter();
  const searchParams = useSearchParams();
  const slug         = params.slug as string;
  const tableToken   = searchParams.get('table');
  const isRtl        = locale === 'ar';

  const { items: cart, addItem, updateQty, setTenant, setTableToken, getTotal, getTotalItems } = useCartStore();

  const [restaurant, setRestaurant]         = useState<Restaurant | null>(null);
  const [categories, setCategories]         = useState<Category[]>([]);
  const [featured, setFeatured]             = useState<MenuItem[]>([]);
  const [loading, setLoading]               = useState(true);
  const [search, setSearch]                 = useState('');
  const [activeCat, setActiveCat]           = useState<number | null>(null);
  const [selectedItem, setSelectedItem]     = useState<MenuItem | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<Addon[]>([]);
  const [itemNotes, setItemNotes]           = useState('');
  const [itemQty, setItemQty]               = useState(1);
  const [showCart, setShowCart]             = useState(false);
  const [tableName, setTableName]           = useState<string | null>(null);

  const categoryRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const contentRef   = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTenant(slug);
    if (tableToken) setTableToken(tableToken);
    loadMenu();
  }, [slug]);

  // Auto-detect active category on scroll
  useEffect(() => {
    const handleScroll = () => {
      if (search) return;
      const scrollY = window.scrollY + 120;
      let current: number | null = null;
      for (const cat of categories) {
        const el = categoryRefs.current[cat.id];
        if (el && el.offsetTop <= scrollY) {
          current = cat.id;
        }
      }
      setActiveCat(current);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [categories, search]);

  const loadMenu = async () => {
    try {
      const res = await api.get(`/menu/${slug}`);
         const restaurantData = res.data.restaurant;
      // Parse social_links if string
if (typeof restaurantData.social_links === 'string') {
  try {
    restaurantData.social_links = JSON.parse(restaurantData.social_links);
  } catch {
    restaurantData.social_links = {};
  }
}

setRestaurant(restaurantData);
      setRestaurant(res.data.restaurant);
      setCategories(res.data.categories ?? []);
      setFeatured(res.data.featured ?? []);
      if (tableToken) {
        try {
          const tableRes = await api.get(`/menu/table/${tableToken}`);
          const tName = tableRes.data.table?.name;
          if (tName) setTableName(typeof tName === 'object' ? (isRtl ? tName.ar : tName.en) : tName);
        } catch {}
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  const getName = (name: { ar: string; en: string } | string | null) => {
    if (!name) return '';
    if (typeof name === 'string') return name;
    return isRtl ? name.ar : name.en;
  };

  const scrollToCategory = (catId: number) => {
    const el = categoryRefs.current[catId];
    if (el) {
      const offset = el.offsetTop - 110;
      window.scrollTo({ top: offset, behavior: 'smooth' });
    }
    setActiveCat(catId);
  };

  const openItem = (item: MenuItem) => {
    setSelectedItem(item);
    setSelectedAddons([]);
    setItemNotes('');
    setItemQty(1);
  };

  const confirmAdd = () => {
    if (!selectedItem) return;
    addItem({ id: selectedItem.id, name: selectedItem.name, price: selectedItem.price, quantity: itemQty, addons: selectedAddons, notes: itemNotes });
    setSelectedItem(null);
  };

  const toggleAddon = (addon: Addon, group: AddonGroup) => {
    if (!group.is_multiple) {
      const ids = group.addons.map(a => a.id);
      setSelectedAddons(prev => [...prev.filter(a => !ids.includes(a.id)), addon]);
    } else {
      setSelectedAddons(prev => prev.find(a => a.id === addon.id) ? prev.filter(a => a.id !== addon.id) : [...prev, addon]);
    }
  };

  const totalItems = getTotalItems();
  const totalPrice = getTotal();
  const itemTotal  = selectedItem ? (selectedItem.price + selectedAddons.reduce((s, a) => s + a.price, 0)) * itemQty : 0;

  const filteredCategories = categories.map(cat => ({
    ...cat,
    items: cat.items.filter(item =>
      !search || item.name.ar.includes(search) || item.name.en.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter(cat => cat.items.length > 0);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ width: 40, height: 40, border: '4px solid #e2e8f0', borderTopColor: '#f97316', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#94a3b8' }}>Restaurant not found</p>
      </div>
    );
  }

  const pc = restaurant.primary_color;
  const iconStyle = {
  width: 38,
  height: 38,
  borderRadius: '50%',
  background: '#f3f4f6',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
};
 

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', background: '#f5f5f5', fontFamily: isRtl ? 'Cairo, sans-serif' : 'Inter, sans-serif' }}>

      {/* ══════════════════════════════════════
          SECTION 1: HEADER (not sticky)
      ══════════════════════════════════════ */}
<div
  style={{
    background: '#f3f3f3',
    overflow: 'hidden',
    position: 'relative',
    direction: 'rtl',
  }}
>

  {/* COVER */}
  <div
    style={{
      height: 168,
      position: 'relative',
      overflow: 'hidden',
      background: restaurant.cover_image
        ? `url(${restaurant.cover_image}) center/cover`
        : '#ececec',
    }}
  >

    {/* grid */}
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `
          linear-gradient(rgba(0,0,0,0.05) 1px, transparent 1px),
          linear-gradient(90deg, rgba(0,0,0,0.05) 1px, transparent 1px)
        `,
        backgroundSize: '22px 22px',
      }}
    />

    {/* dark fade bottom */}
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'linear-gradient(to bottom, rgba(255,255,255,0.15) 0%, rgba(0,0,0,0.55) 100%)',
      }}
    />

    {/* green circles */}
    <div
      style={{
        position: 'absolute',
        top: -95,
        right: -95,
        width: 230,
        height: 230,
        borderRadius: '50%',
        border: `34px solid ${pc}`,
      }}
    />

    <div
      style={{
        position: 'absolute',
        top: -58,
        right: 42,
        width: 118,
        height: 118,
        borderRadius: '50%',
        border: `22px solid ${pc}`,
      }}
    />

    {/* title */}
    <div
      style={{
        position: 'absolute',
        top: 58,
        right: 95,
        display: 'flex',
        alignItems: 'center',
        gap: 22,
      }}
    >

      {/* star */}
      <div
        style={{
          width: 18,
          height: 18,
          background: pc,
          transform: 'rotate(45deg)',
          borderRadius: 3,
          flexShrink: 0,
        }}
      />

      <h1
        style={{
          margin: 0,
          color: pc,
          fontSize: 56,
          fontWeight: 900,
          fontFamily: 'Cairo, sans-serif',
          lineHeight: 1,
          letterSpacing: '-2px',
        }}
      >
        {restaurant.name}
      </h1>
    </div>
  </div>

  {/* BOTTOM BAR */}
  <div
    style={{
      position: 'relative',
      marginTop: -2,
      height: 70,
      background: '#efefef',
    }}
  >

    {/* logo */}
    <div
      style={{
        position: 'absolute',
        right: 112,
        bottom: 0,
        width: 84,
        height: 84,
        background: '#6d351d',
        overflow: 'hidden',
        zIndex: 5,
      }}
    >
      {restaurant.logo ? (
        <img
          src={restaurant.logo}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />
      ) : null}
    </div>

    {/* restaurant type */}
    <div
      style={{
        position: 'absolute',
        right: 210,
        top: -18,
        color: '#fff',
        fontSize: 18,
        fontWeight: 800,
        fontFamily: 'Cairo, sans-serif',
        textShadow: '0 2px 10px rgba(0,0,0,0.35)',
      }}
    >
     {restaurant.name}
    </div>

    {/* social */}
    <div
      style={{
        position: 'absolute',
        right: 210,
        top: 12,
        display: 'flex',
        gap: 8,
      }}
    >

      {restaurant.social_links?.instagram && (
  <a href={restaurant.social_links.instagram} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#777" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5"/>
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
    </svg>
  </a>
)}

{restaurant.social_links?.facebook && (
  <a href={restaurant.social_links.facebook} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
    <svg width="15" height="15" viewBox="0 0 24 24" fill="#777">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
    </svg>
  </a>
)}

      {restaurant.social_links?.location && (
        <a href={restaurant.social_links.location}>
          <MapPin size={15} color="#777" />
        </a>
      )}

      {restaurant.contact_phone && (
        <a href={`tel:${restaurant.contact_phone}`}>
          <Phone size={15} color="#777" />
        </a>
      )}
    </div>

    {/* delivery */}
    <div
      style={{
        position: 'absolute',
        right: 210,
        bottom: 6,
        background: '#fff',
        borderRadius: 999,
        padding: '7px 16px',
        fontSize: 13,
        fontWeight: 800,
        color: '#333',
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        fontFamily: 'Cairo, sans-serif',
      }}
    >
      مدة التوصيل: 30-45 دقيقة
    </div>
  </div>
</div>

{/* TABLE BADGE */}
{tableToken && (
  <div style={{ background: '#fff', padding: '10px 16px', borderBottom: '1px solid #f0f0f0' }}>
    <div style={{ padding: '10px 14px', borderRadius: 12, background: `${pc}12`, border: `1px solid ${pc}30`, display: 'flex', alignItems: 'center', gap: 10 }}>
      {/* <div style={{ width: 34, height: 34, borderRadius: 8, background: `${pc}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 18 }}>
      
      </div> */}
      <div>
        <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: pc }}>
          {tableName
            ? (isRtl ? `طاولة: ${tableName}` : `Table: ${tableName}`)
            : (isRtl ? 'طلب صالة' : 'Dine In')
          }
        </p>
        <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
          {isRtl ? 'طلبك سيصل مباشرة لطاولتك' : 'Your order will be delivered to your table'}
        </p>
      </div>
    </div>
  </div>
)}

      {/* ══════════════════════════════════════
          SECTION 2: STICKY BAR (search + categories)
      ══════════════════════════════════════ */}
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', borderBottom: '1px solid #ebebeb', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>

        {/* Search */}
        <div style={{ padding: '10px 16px 8px' }}>
          <div style={{ position: 'relative' }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%', boxSizing: 'border-box',
                paddingTop: 10, paddingBottom: 10,
                paddingInlineStart: 16, paddingInlineEnd: 44,
                border: '1px solid #ebebeb', borderRadius: 12,
                fontSize: 14, outline: 'none',
                background: '#f7f7f7', color: '#1e293b',
                fontFamily: 'inherit',
              }}
              placeholder={isRtl ? 'ابحث عن وجبة...' : 'Search for a dish...'}
            />
            <div style={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', insetInlineEnd: 14, color: '#94a3b8', pointerEvents: 'none', display: 'flex' }}>
              <Search size={17} />
            </div>
          </div>
        </div>

        {/* Categories */}
        <div style={{ display: 'flex', gap: 8, padding: '0 16px 10px', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => scrollToCategory(cat.id)}
              style={{
                whiteSpace: 'nowrap', flexShrink: 0,
                padding: '7px 16px', borderRadius: 30,
                fontSize: 13, fontWeight: 600,
                border: 'none', cursor: 'pointer',
                background: activeCat === cat.id ? pc : '#f1f5f9',
                color: activeCat === cat.id ? '#fff' : '#64748b',
                fontFamily: 'inherit',
                transition: 'all 0.2s',
              }}
            >
              {getName(cat.name)}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════
          SECTION 3: CONTENT
      ══════════════════════════════════════ */}
      <div ref={contentRef} style={{ maxWidth: 680, margin: '0 auto', paddingBottom: 120 }}>

        {/* Featured */}
        {!search && featured.length > 0 && (
          <div style={{ background: '#fff', padding: '16px', marginBottom: 8 }}>
            <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700, color: '#1e293b' }}>
              {isRtl ? 'اختيارات على ذوقك' : 'Popular Items'}
            </h2>
            <div style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 4 }}>
              {featured.map(item => {
                const inCart = cart.find(c => c.id === item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => openItem(item)}
                    style={{ flexShrink: 0, width: 160, background: '#fff', borderRadius: 16, overflow: 'hidden', border: '1px solid #e2e8f0', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = `0 8px 24px ${pc}30`; (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)'; (e.currentTarget as HTMLDivElement).style.transform = 'none'; }}
                  >
                    <div style={{ height: 110, background: '#f1f5f9', overflow: 'hidden', position: 'relative' }}>
                      {item.image
                        ? <img src={item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36 }}>🍽️</div>
                      }
                      {inCart && (
                        <div style={{ position: 'absolute', top: 6, insetInlineEnd: 6, background: pc, color: '#fff', width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>
                          {inCart.quantity}
                        </div>
                      )}
                    </div>
                    <div style={{ padding: '10px' }}>
                      <p style={{ margin: '0 0 6px', fontWeight: 600, fontSize: 12, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {getName(item.name)}
                      </p>
                      <p style={{ margin: '0 0 4px', fontSize: 11, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {getName(item.description)}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 700, fontSize: 13, color: pc }}>
                          {item.price} {restaurant.currency_symbol}
                        </span>
                        <div style={{ width: 24, height: 24, borderRadius: '50%', background: pc, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Plus size={13} color="#fff" />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Categories & Items */}
        {filteredCategories.map(cat => (
          <div
            key={cat.id}
            ref={el => { categoryRefs.current[cat.id] = el; }}
            style={{ background: '#fff', marginBottom: 8 }}
          >
            <h2 style={{ margin: 0, padding: '14px 16px 10px', fontSize: 16, fontWeight: 700, color: '#1e293b', borderBottom: '1px solid #f5f5f5', textAlign: isRtl ? 'right' : 'left' }}>
              {getName(cat.name)}
            </h2>
            <div>
              {cat.items.map((item, idx) => {
                const inCart = cart.find(c => c.id === item.id);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '14px 16px',
                      borderBottom: idx < cat.items.length - 1 ? '1px solid #f8f8f8' : 'none',
                      cursor: 'pointer', background: '#fff',
                    }}
                    onClick={() => openItem(item)}
                    onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = '#fafafa'}
                    onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = '#fff'}
                  >
                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0, textAlign: isRtl ? 'right' : 'left' }}>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: 14, color: '#1e293b' }}>
                        {getName(item.name)}
                      </p>
                      {item.description && (
                        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94a3b8', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.5 }}>
                          {getName(item.description)}
                        </p>
                      )}
                      <p style={{ margin: '8px 0 0', fontWeight: 700, fontSize: 14, color: '#1e293b' }}>
                        {item.price}.00 {restaurant.currency_symbol}
                      </p>
                    </div>

                    {/* Image + Add Button */}
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <div style={{ width: 90, height: 90, borderRadius: 12, overflow: 'hidden', background: '#f1f5f9' }}>
                        {item.image
                          ? <img src={item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>🍽️</div>
                        }
                      </div>

                      {inCart ? (
                        <div
                          style={{ position: 'absolute', bottom: -8, insetInlineEnd: -8, display: 'flex', alignItems: 'center', gap: 4, background: '#fff', borderRadius: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.15)', border: `1px solid ${pc}30`, padding: '2px 6px' }}
                          onClick={e => e.stopPropagation()}
                        >
                          <button onClick={() => updateQty(item.id, -1)}
                            style={{ width: 20, height: 20, borderRadius: '50%', border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Minus size={10} color="#64748b" />
                          </button>
                          <span style={{ fontSize: 12, fontWeight: 700, color: pc, minWidth: 16, textAlign: 'center' }}>
                            {inCart.quantity}
                          </span>
                          <button onClick={() => updateQty(item.id, 1)}
                            style={{ width: 20, height: 20, borderRadius: '50%', border: 'none', background: pc, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Plus size={10} color="#fff" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={e => { e.stopPropagation(); openItem(item); }}
                          style={{ position: 'absolute', bottom: -8, insetInlineEnd: -8, width: 28, height: 28, borderRadius: '50%', background: pc, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 2px 8px ${pc}50` }}
                          onMouseEnter={e => (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.1)'}
                          onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'}
                        >
                          <Plus size={14} color="#fff" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ══ CART BAR ══ */}
      {totalItems > 0 && (
        <div style={{ position: 'fixed', bottom: 0, insetInlineStart: 0, insetInlineEnd: 0, zIndex: 20, background: '#fff', borderTop: '1px solid #e2e8f0', padding: '12px 16px' }}>
          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            <button
              onClick={() => setShowCart(true)}
              style={{ width: '100%', background: pc, color: '#fff', border: 'none', borderRadius: 16, padding: '14px 20px', fontWeight: 700, fontSize: 15, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: 'inherit' }}
            >
              <span style={{ background: 'rgba(255,255,255,0.25)', borderRadius: 10, padding: '2px 10px', fontSize: 13 }}>{totalItems}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShoppingCart size={16} />
                {isRtl ? 'عرض السلة' : 'View Cart'}
              </span>
              <span>{totalPrice.toFixed(2)} {restaurant.currency_symbol}</span>
            </button>
          </div>
        </div>
      )}

      {/* ══ CART DRAWER ══ */}
      {showCart && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex' }} dir={isRtl ? 'rtl' : 'ltr'}>
          <div style={{ flex: 1, background: 'rgba(0,0,0,0.5)' }} onClick={() => setShowCart(false)} />
          <div style={{ width: '100%', maxWidth: 360, background: '#fff', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #f1f5f9' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#1e293b' }}>
                {isRtl ? 'سلة المشتريات' : 'Your Cart'}
              </h2>
              <button onClick={() => setShowCart(false)}
                style={{ width: 32, height: 32, borderRadius: '50%', background: '#f1f5f9', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} color="#64748b" />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
              {cart.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, color: '#94a3b8' }}>
                  <ShoppingCart size={48} style={{ marginBottom: 12, opacity: 0.3 }} />
                  <p style={{ margin: 0, fontSize: 14 }}>{isRtl ? 'اضغط لإضافة صنف' : 'Add items to cart'}</p>
                </div>
              ) : cart.map(item => (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid #f8fafc' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: 13, color: '#1e293b' }}>
                      {typeof item.name === 'object' ? (isRtl ? item.name.ar : item.name.en) : item.name}
                    </p>
                    {item.addons.length > 0 && (
                      <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
                        + {item.addons.map(a => typeof a.name === 'object' ? (isRtl ? a.name.ar : a.name.en) : a.name).join(', ')}
                      </p>
                    )}
                    <p style={{ margin: '4px 0 0', fontWeight: 700, fontSize: 13, color: pc }}>
                      {((item.price + item.addons.reduce((s, a) => s + a.price, 0)) * item.quantity).toFixed(2)} {restaurant.currency_symbol}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={() => updateQty(item.id, -1)}
                      style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Minus size={11} color="#64748b" />
                    </button>
                    <span style={{ fontWeight: 700, fontSize: 14, width: 20, textAlign: 'center', color: '#1e293b' }}>{item.quantity}</span>
                    <button onClick={() => updateQty(item.id, 1)}
                      style={{ width: 26, height: 26, borderRadius: '50%', border: 'none', background: pc, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Plus size={11} color="#fff" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {cart.length > 0 && (
              <div style={{ padding: '16px 20px', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                  <span style={{ fontSize: 14, color: '#64748b' }}>{isRtl ? 'المجموع' : 'Total'}</span>
                  <span style={{ fontWeight: 700, fontSize: 16, color: '#1e293b' }}>{totalPrice.toFixed(2)} {restaurant.currency_symbol}</span>
                </div>
                <button
                  onClick={() => { setShowCart(false); router.push(`/${locale}/menu/${slug}/order${tableToken ? `?table=${tableToken}` : ''}`); }}
                  style={{ width: '100%', background: pc, color: '#fff', border: 'none', borderRadius: 14, padding: '14px', fontWeight: 700, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  {isRtl ? 'إتمام الطلب' : 'Checkout'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ ITEM MODAL ══ */}
      {selectedItem && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
          onClick={() => setSelectedItem(null)}>
          <div style={{ background: '#fff', borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 680, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={e => e.stopPropagation()}>
            <div style={{ position: 'relative' }}>
              <div style={{ height: selectedItem.image ? 220 : 60, background: '#f1f5f9', borderRadius: '24px 24px 0 0', overflow: 'hidden' }}>
                {selectedItem.image && <img src={selectedItem.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              </div>
              <button onClick={() => setSelectedItem(null)}
                style={{ position: 'absolute', top: 12, insetInlineEnd: 12, width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
                <X size={16} color="#1e293b" />
              </button>
            </div>
            <div style={{ padding: '20px 20px 32px' }}>
              <div style={{ marginBottom: 20 }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#1e293b' }}>{getName(selectedItem.name)}</h2>
                {selectedItem.description && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>{getName(selectedItem.description)}</p>}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                  <span style={{ fontWeight: 800, fontSize: 20, color: pc }}>{selectedItem.price} {restaurant.currency_symbol}</span>
                  {selectedItem.calories && <span style={{ fontSize: 12, color: '#94a3b8', background: '#f1f5f9', padding: '3px 10px', borderRadius: 20 }}>{selectedItem.calories} kcal</span>}
                </div>
              </div>

              {selectedItem.addon_groups?.map(group => (
                <div key={group.id} style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{getName(group.name)}</h3>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, background: group.is_required ? '#fee2e2' : '#f1f5f9', color: group.is_required ? '#ef4444' : '#64748b' }}>
                      {group.is_required ? (isRtl ? 'مطلوب' : 'Required') : (isRtl ? 'اختياري' : 'Optional')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {group.addons.map(addon => {
                      const selected = !!selectedAddons.find(a => a.id === addon.id);
                      return (
                        <button key={addon.id} onClick={() => toggleAddon(addon, group)}
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, border: `2px solid ${selected ? pc : '#e2e8f0'}`, background: selected ? `${pc}08` : '#fff', cursor: 'pointer' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${selected ? pc : '#cbd5e1'}`, background: selected ? pc : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              {selected && <span style={{ color: '#fff', fontSize: 11 }}>✓</span>}
                            </div>
                            <span style={{ fontSize: 13, color: '#1e293b', fontWeight: 500 }}>{getName(addon.name)}</span>
                          </div>
                          {addon.price > 0 && <span style={{ fontSize: 13, fontWeight: 700, color: pc }}>+{addon.price} {restaurant.currency_symbol}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#1e293b', marginBottom: 8 }}>
                  {isRtl ? 'ملاحظات' : 'Notes'} <span style={{ fontWeight: 400, color: '#94a3b8', fontSize: 12 }}>({isRtl ? 'اختياري' : 'optional'})</span>
                </label>
                <textarea value={itemNotes} onChange={e => setItemNotes(e.target.value)} rows={2}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 13, outline: 'none', background: '#f8fafc', color: '#1e293b', resize: 'none', fontFamily: 'inherit' }}
                  placeholder={isRtl ? 'مثال: بدون بصل...' : 'e.g. No onions...'} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc', borderRadius: 16, padding: '14px 18px', marginBottom: 20 }}>
                <span style={{ fontWeight: 600, fontSize: 15, color: '#1e293b' }}>{isRtl ? 'الكمية' : 'Quantity'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <button onClick={() => setItemQty(q => Math.max(1, q - 1))}
                    style={{ width: 36, height: 36, borderRadius: '50%', border: `2px solid ${pc}`, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Minus size={15} color={pc} />
                  </button>
                  <span style={{ fontWeight: 800, fontSize: 20, color: '#1e293b', width: 24, textAlign: 'center' }}>{itemQty}</span>
                  <button onClick={() => setItemQty(q => q + 1)}
                    style={{ width: 36, height: 36, borderRadius: '50%', border: 'none', background: pc, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Plus size={15} color="#fff" />
                  </button>
                </div>
              </div>

              <button onClick={confirmAdd}
                style={{ width: '100%', background: pc, color: '#fff', border: 'none', borderRadius: 16, padding: '16px', fontWeight: 800, fontSize: 16, cursor: 'pointer', fontFamily: 'inherit' }}>
                {isRtl ? `إضافة للطلب • ${itemTotal.toFixed(2)} ${restaurant.currency_symbol}` : `Add to Order • ${itemTotal.toFixed(2)} ${restaurant.currency_symbol}`}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}