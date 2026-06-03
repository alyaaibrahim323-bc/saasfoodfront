'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';

export default function TableQRPage() {
  const locale = useLocale();
  const router = useRouter();
  const params = useParams();
  const token  = params.token as string;

  useEffect(() => {
    loadTable();
  }, [token]);

  const loadTable = async () => {
    try {
      const res = await api.get(`/menu/table/${token}`);
      const slug = res.data.tenant_slug;
      router.replace(`/${locale}/menu/${slug}?table=${token}`);
    } catch {
      router.replace(`/${locale}/login`);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50">
      <div className="animate-spin w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full" />
    </div>
  );
}