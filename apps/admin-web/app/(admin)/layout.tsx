import type { ReactNode } from 'react';
import { AdminFrame } from './AdminFrame';

// The signed-in area: every route in this group shares the app shell, which stays
// mounted across client-side navigation. URLs are unchanged (route groups add no
// path segment).
interface AdminLayoutProps {
  children: ReactNode;
  params?: Promise<Record<string, never>>;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  return <AdminFrame>{children}</AdminFrame>;
}
