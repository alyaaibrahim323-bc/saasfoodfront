'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, ChefHat } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

const schema = z.object({
  email:    z.string().email('Invalid email'),
  password: z.string().min(6, 'Min 6 characters'),
});

type FormData = z.infer<typeof schema>;

const SA_EMAILS = ['admin@deebix.com', 'support@deebix.com'];

export default function LoginPage() {
  const t      = useTranslations('auth');
  const locale = useLocale();
  const router = useRouter();
  const { login } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading]           = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

 useEffect(() => {
  const token = localStorage.getItem('restaurant_token');
  if (token) {
    const userData = JSON.parse(localStorage.getItem('user') ?? '{}');
    const role = userData.role;
    if (role === 'cashier') {
      router.push(`/${locale}/pos`);
    } else if (role === 'chef') {
      router.push(`/${locale}/kds`);
    } else if (role === 'delivery') {
      router.push(`/${locale}/dashboard/orders`);
    } else {
      router.push(`/${locale}/dashboard`);
    }
  }
}, [locale, router]);

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const isSuperAdmin = SA_EMAILS.includes(data.email.toLowerCase());

      if (isSuperAdmin) {
        const res   = await api.post('/sa-auth/login', data);
        const token = res.data.token;
        localStorage.setItem('sa_token', token);
        document.cookie = `sa_token=${token}; path=/; max-age=${60 * 60 * 8}`;
        toast.success('Welcome, Admin!');
        const saPath = process.env.NEXT_PUBLIC_SA_SECRET_PATH || '__secret_sa';
        router.push(`/${locale}/${saPath}/dashboard`);
      } else {
        const res = await api.post('/auth/login', data);
        const { token, user, tenant } = res.data;
        login(token, user, tenant);
        document.cookie = `restaurant_token=${token}; path=/; max-age=${60 * 60 * 24 * 30}`;
        toast.success(t('loginSuccess'));
if (user.role === 'cashier') {
  router.push(`/${locale}/pos`);
} else if (user.role === 'chef') {
  router.push(`/${locale}/kds`);
} else if (user.role === 'delivery') {
  router.push(`/${locale}/dashboard/orders`);
} else {
  router.push(`/${locale}/dashboard`);
}      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('loginError'));
    } finally {
      setLoading(false);
    }
  };

  return (
<div style={{minHeight: '100vh', background: 'linear-gradient(135deg, #fff7ed, #f1f5f9)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'}}>      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-orange-500 rounded-2xl mb-4 shadow-lg shadow-orange-200">
            <ChefHat className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Deebix Food</h1>
          <p className="text-slate-500 text-sm mt-1">{t('welcomeBack')}</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-8">
          <h2 className="text-xl font-bold text-slate-800 mb-6">{t('login')}</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('email')}
              </label>
              <input
                type="email"
                {...register('email')}
                className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 outline-none transition-all focus:ring-2 focus:ring-orange-300 ${
                  errors.email
                    ? 'border-red-300 bg-red-50'
                    : 'border-slate-200 focus:border-orange-400'
                }`}
                placeholder="example@restaurant.com"
              />
              {errors.email && (
                <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('password')}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  className={`w-full px-4 py-3 rounded-xl border text-slate-800 placeholder-slate-400 outline-none transition-all focus:ring-2 focus:ring-orange-300 ${
                    locale === 'ar' ? 'pl-12' : 'pr-12'
                  } ${
                    errors.password
                      ? 'border-red-300 bg-red-50'
                      : 'border-slate-200 focus:border-orange-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${
                    locale === 'ar' ? 'left-4' : 'right-4'
                  }`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-70 text-white py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 shadow-md"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('login')}
            </button>

          </form>
        </div>

        {/* Language Switch */}
        <div className="text-center mt-4">
          
            <a href={locale === 'ar' ? '/en/login' : '/ar/login'}
            className="text-slate-500 hover:text-orange-500 text-sm transition-colors"
          >
            {locale === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
          </a>
        </div>

      </div>
    </div>
  );
}