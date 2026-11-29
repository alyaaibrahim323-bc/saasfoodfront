'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export interface PlanFeatures {
  menu: boolean;
  orders: boolean;
  qr_tables: boolean;
  crm: boolean;
  promo_codes: boolean;
  reports: 'basic' | 'full';
  branches: number;
  staff_accounts: number;
  paymob: boolean;
  erp: boolean;
  kds: boolean;
  pos: boolean;
  loyalty: boolean;
  multi_language: boolean;
}

export interface PlanInfo {
  name: string;
  slug: 'starter' | 'professional' | 'enterprise';
  subscription_status: 'trial' | 'active' | 'expired' | 'cancelled';
  days_remaining: number;
  is_on_trial: boolean;
}

interface UsePlanFeaturesReturn {
  features: PlanFeatures | null;
  plan: PlanInfo | null;
  role: string | null;
  loading: boolean;
  has: (feature: keyof PlanFeatures) => boolean;
  get: (feature: keyof PlanFeatures) => any;
  canAccess: (section: string) => boolean;
  isOwner: () => boolean;
  isManager: () => boolean;
  isCashier: () => boolean;
  isChef: () => boolean;
}

const DEFAULT_FEATURES: PlanFeatures = {
  menu: true, orders: true, qr_tables: true,
  crm: true, promo_codes: true, reports: 'basic',
  branches: 1, staff_accounts: 3,
  paymob: false, erp: false, kds: false,
  pos: false, loyalty: false, multi_language: true,
};

const ROLE_ACCESS: Record<string, string[]> = {
  owner:   ['*'],
  manager: ['orders', 'menu', 'reports', 'crm', 'kds', 'pos', 'tables', 'promotions', 'branches'],
  cashier: ['orders', 'pos'],
  chef:    ['kds'],
};

// Module-level cache
let _cache: {
  features: PlanFeatures;
  plan: PlanInfo;
  role: string;
} | null = null;

export function clearPlanFeaturesCache() {
  _cache = null;
}

export function usePlanFeatures(): UsePlanFeaturesReturn {
  const [data, setData]       = useState(_cache);
  const [loading, setLoading] = useState(!_cache);

  useEffect(() => {
    if (_cache) {
      setData(_cache);
      setLoading(false);
      return;
    }
    load();
  }, []);

  const load = async () => {
    try {
      const res = await api.get('/restaurant/plan-features');
      const loaded = {
        features: res.data.features as PlanFeatures,
        plan:     res.data.plan     as PlanInfo,
        role:     res.data.role     as string,
      };
      _cache = loaded;
      setData(loaded);
    } catch {
      // fallback — don't cache errors
      setData({
        features: DEFAULT_FEATURES,
        plan: {
          name: 'Starter', slug: 'starter',
          subscription_status: 'active',
          days_remaining: 0, is_on_trial: false,
        },
        role: 'owner',
      });
    } finally {
      setLoading(false);
    }
  };

  const features = data?.features ?? null;
  const plan     = data?.plan     ?? null;
  const role     = data?.role     ?? null;

  const has = (feature: keyof PlanFeatures): boolean => {
    const f = features ?? DEFAULT_FEATURES;
    const v = f[feature];
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number')  return v !== 0;
    if (typeof v === 'string')  return !['false', 'basic'].includes(v);
    return false;
  };

  const get = (feature: keyof PlanFeatures): any => {
    return (features ?? DEFAULT_FEATURES)[feature];
  };

  const canAccess = (section: string): boolean => {
    if (!role) return false;
    const allowed = ROLE_ACCESS[role] ?? [];
    return allowed.includes('*') || allowed.includes(section);
  };

  return {
    features, plan, role, loading,
    has, get, canAccess,
    isOwner:   () => role === 'owner',
    isManager: () => role === 'manager',
    isCashier: () => role === 'cashier',
    isChef:    () => role === 'chef',
  };
}