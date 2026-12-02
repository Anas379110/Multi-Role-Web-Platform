'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {getSession, getToken, type Session} from '@/lib/auth';
import {AppHeader} from '@/components/app-header';

type UserRow = { id: string; name: string; email: string; role: string; createdAt: string };
const ROLES = ['Admin', 'Manager', 'Employee', 'Customer'];

export default function AdminUsersPage() {
  const t = useTranslations('users');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = typeof window !== 'undefined' ? getSession() : null;

  useEffect(() => {
    if (!session) router.replace(`/${locale}/login`);
    else if (session.role !== 'Admin') router.replace(`/${locale}/dashboard`);
  }, [session, router, locale]);

  const token = getToken();
  const users = useQuery({
    queryKey: ['users'],
    queryFn: () => api<UserRow[]>('/users', { token }),
    enabled: Boolean(session?.role === 'Admin' && token),
  });
  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      api<UserRow>(`/users/${id}/role`, { method: 'PATCH', body: { role }, token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  if (!session || session.role !== 'Admin') return null;
  return (
    <>
      <AppHeader session={session as Session} />
      <main>
        <div className="page-head">
          <h1>{t('title')}</h1>
        </div>
        {updateRole.isError && <div className="alert-error" role="alert">{t('roleUpdateFailed')}</div>}
        {users.isPending && <p className="loading-line">{t('loading')}</p>}
        {users.isError && <div className="alert-error" role="alert">{t('loadFailed')}</div>}
        {users.data && users.data.length === 0 && <p className="empty">{t('empty')}</p>}
        {users.data && users.data.length > 0 && (
          <table className="table">
            <thead>
              <tr><th>{t('name')}</th><th>{t('email')}</th><th>{t('role')}</th><th>{t('joined')}</th></tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      aria-label={t('role')}
                      value={u.role}
                      onChange={(e) => updateRole.mutate({ id: u.id, role: e.target.value })}
                    >
                      {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                  </td>
                  <td>{new Date(u.createdAt).toLocaleDateString(locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </>
  );
}
