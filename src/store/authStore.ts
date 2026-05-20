import { create } from 'zustand';

interface User {
  id: number;
  name: string;
  email: string;
  tenant_slug: string;
  role: string;
  branch_id: number | null;
}

interface Tenant {
  id: number;
  name: string;
  slug: string;
  erp_enabled: boolean;
  plan: string;
}

interface AuthState {
  user: User | null;
  tenant: Tenant | null;
  token: string | null;
  isAuthenticated: boolean;
  setUser: (user: User) => void;
  setTenant: (tenant: Tenant) => void;
  setToken: (token: string) => void;
  login: (token: string, user: User, tenant: Tenant) => void;
  logout: () => void;
  hydrate: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  tenant: null,
  token: null,
  isAuthenticated: false,

  setUser: (user) => set({ user }),
  setTenant: (tenant) => set({ tenant }),
  setToken: (token) => set({ token }),

  login: (token, user, tenant) => {
    localStorage.setItem('restaurant_token', token);
    localStorage.setItem('tenant_id', tenant.slug);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('tenant', JSON.stringify(tenant));

    set({ token, user, tenant, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('restaurant_token');
    localStorage.removeItem('tenant_id');
    localStorage.removeItem('user');
    localStorage.removeItem('tenant');

    set({ token: null, user: null, tenant: null, isAuthenticated: false });
  },

  hydrate: () => {
    if (typeof window === 'undefined') return;

    const token  = localStorage.getItem('restaurant_token');
    const user   = localStorage.getItem('user');
    const tenant = localStorage.getItem('tenant');

    if (token && user && tenant) {
      set({
        token,
        user: JSON.parse(user),
        tenant: JSON.parse(tenant),
        isAuthenticated: true,
      });
    }
  },
}));