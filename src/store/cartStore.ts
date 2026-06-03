import { create } from 'zustand';

interface Addon {
  id: number;
  name: { ar: string; en: string };
  price: number;
}

interface CartItem {
  id: number;
  name: { ar: string; en: string };
  price: number;
  quantity: number;
  addons: Addon[];
  notes: string;
}

interface CartState {
  items: CartItem[];
  tenantSlug: string;
  tableToken: string | null;
  addItem: (item: CartItem) => void;
  removeItem: (id: number) => void;
  updateQty: (id: number, delta: number) => void;
  clearCart: () => void;
  setTenant: (slug: string) => void;
  setTableToken: (token: string | null) => void;
  getTotal: () => number;
  getTotalItems: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  tenantSlug: '',
  tableToken: null,

  addItem: (item) => {
    set((state) => {
      const existing = state.items.find(i => i.id === item.id);
      if (existing) {
        return {
          items: state.items.map(i =>
            i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
          )
        };
      }
      return { items: [...state.items, item] };
    });
    // Save to sessionStorage
    const slug = get().tenantSlug;
    if (slug) {
      sessionStorage.setItem(`cart_${slug}`, JSON.stringify(get().items));
    }
  },

  removeItem: (id) => {
    set(state => ({ items: state.items.filter(i => i.id !== id) }));
  },

  updateQty: (id, delta) => {
    set(state => ({
      items: state.items
        .map(i => i.id === id ? { ...i, quantity: i.quantity + delta } : i)
        .filter(i => i.quantity > 0)
    }));
    const slug = get().tenantSlug;
    if (slug) {
      sessionStorage.setItem(`cart_${slug}`, JSON.stringify(get().items));
    }
  },

  clearCart: () => {
    const slug = get().tenantSlug;
    if (slug) sessionStorage.removeItem(`cart_${slug}`);
    set({ items: [] });
  },

  setTenant: (slug) => {
    set({ tenantSlug: slug });
    // Load from sessionStorage
    const saved = sessionStorage.getItem(`cart_${slug}`);
    if (saved) {
      set({ items: JSON.parse(saved) });
    }
  },

  setTableToken: (token) => set({ tableToken: token }),

  getTotal: () => {
    return get().items.reduce((sum, item) => {
      const addonsTotal = item.addons.reduce((s, a) => s + a.price, 0);
      return sum + (item.price + addonsTotal) * item.quantity;
    }, 0);
  },

  getTotalItems: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0);
  },
}));