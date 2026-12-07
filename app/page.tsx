
import { redirect } from 'next/navigation';
import {
  getSession,
  getDashboardPathForRole,
} from '@/lib/auth';

export default async function HomePage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  redirect(getDashboardPathForRole(session.role));
}
