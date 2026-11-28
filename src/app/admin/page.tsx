import AdminApp from '@/components/admin/AdminApp';

export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function Page() {
  return <AdminApp />;
}
