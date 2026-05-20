import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Toaster } from 'react-hot-toast';
import '../globals.css';

export const metadata: Metadata = {
  title: 'Deebix Food',
  description: 'Restaurant Management Platform',
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const messages = await getMessages();
  const isRtl = locale === 'ar';

  return (
    <html lang={locale} dir={isRtl ? 'rtl' : 'ltr'}>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
          <Toaster
            position={isRtl ? 'top-left' : 'top-right'}
            toastOptions={{
              duration: 3000,
              style: {
                fontFamily: isRtl ? 'Cairo, sans-serif' : 'Inter, sans-serif',
              },
            }}
          />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}