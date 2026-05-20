import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor — بيضيف الـ token والـ tenant تلقائياً
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('restaurant_token');
    const tenantId = localStorage.getItem('tenant_id');

    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    }
  }
  return config;
});

// Response interceptor — بيتعامل مع الـ errors تلقائياً
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('restaurant_token');
        localStorage.removeItem('tenant_id');
        window.location.href = '/ar/login';
      }
    }
    return Promise.reject(error);
  }
);

// Super Admin API — بيستخدم sa_token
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
        const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH;
        window.location.href = `/ar/${saPath}`;
      }
    }
    return Promise.reject(error);
  }
);

export { api, saApi };