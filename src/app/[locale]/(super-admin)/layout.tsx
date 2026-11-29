import type { ReactNode } from 'react';

// لوحة الإدارة متظهرش في نتائج جوجل
export const metadata = {
  title: 'Deebix Admin',
  robots: { index: false, follow: false },
};

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}