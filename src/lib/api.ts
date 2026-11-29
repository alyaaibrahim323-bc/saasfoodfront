import axios from 'axios';

// ─── Helper: sync token to cookie عشان الـ middleware يقدر يقراه ────
function setTokenCookie(name: string, value: string | null) {
  if (typeof document === 'undefined') return;
  if (value) {
    document.cookie = `${name}=${value}; path=/; max-age=86400; SameSite=Lax`;
  } else {
    document.cookie = `${name}=; path=/; max-age=0`;
  }
}

// ─── Restaurant API ───────────────────────────────────────────────────
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('restaurant_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
      // sync to cookie عشان middleware يشوفه
      setTokenCookie('restaurant_token', token);
    }
  }
   const tenantId = localStorage.getItem('tenant_id');
    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    }
  
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('restaurant_token');
        localStorage.removeItem('tenant_id');
        localStorage.removeItem('user_role');
        setTokenCookie('restaurant_token', null);
        setTokenCookie('user_role', null);
        window.location.href = '/ar/login';
      }
    }
    return Promise.reject(error);
  }
);

// ─── Super Admin API ──────────────────────────────────────────────────
const saApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

saApi.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('sa_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
      setTokenCookie('sa_token', token);
    }
  }
  return config;
});

saApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('sa_token');
        setTokenCookie('sa_token', null);
        const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH;
        window.location.href = `/ar/${saPath}`;
      }
    }
    return Promise.reject(error);
  }
);

// ─── Auth helpers ─────────────────────────────────────────────────────
export function saveRestaurantAuth(token: string, role: string, tenantId?: string) {
  localStorage.setItem('restaurant_token', token);
  localStorage.setItem('user_role', role);
  if (tenantId) localStorage.setItem('tenant_id', tenantId);
  setTokenCookie('restaurant_token', token);
  setTokenCookie('user_role', role);
}

export function clearRestaurantAuth() {
  localStorage.removeItem('restaurant_token');
  localStorage.removeItem('tenant_id');
  localStorage.removeItem('user_role');
  setTokenCookie('restaurant_token', null);
  setTokenCookie('user_role', null);
}

export function getUserRole(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('user_role');
}

export { api, saApi };