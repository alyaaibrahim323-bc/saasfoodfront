'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { api } from '@/lib/api';
import { Shield, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SuperAdminLoginPage() {
  const locale = useLocale();
  const router = useRouter();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [loading, setLoading]   = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('sa_token');
    if (token) {
      const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH ?? '__secret_sa';
      router.push(`/${locale}/${saPath}/dashboard`);
    }
  }, [locale, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res   = await api.post('/sa-auth/login', { email, password });
      const token = res.data.token as string;
      localStorage.setItem('sa_token', token);
      localStorage.setItem('sa_admin', JSON.stringify(res.data.admin));
      document.cookie = `sa_token=${token}; path=/; max-age=${60 * 60 * 8}`;
      toast.success('Welcome, Admin!');
      const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH ?? '__secret_sa';
      router.push(`/${locale}/${saPath}/dashboard`);
    } catch {
      toast.error('Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-slate-700 rounded-2xl mb-4">
            <Shield className="w-7 h-7 text-slate-300" />
          </div>
          <h1 className="text-xl font-bold text-white">System Access</h1>
          <p className="text-slate-500 text-sm mt-1">Deebix Management Console</p>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 bg-slate-900 border border-slate-600 text-white rounded-xl outline-none focus:border-slate-400 text-sm"
                placeholder="admin@deebix.com"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3 pr-10 bg-slate-900 border border-slate-600 text-white rounded-xl outline-none focus:border-slate-400 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-slate-600 hover:bg-slate-500 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}