'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {getSession, getToken, type Session} from '@/lib/auth';
import {AppHeader} from '@/components/app-header';

type Notification = { id: string; type: string; message: string; read: boolean; createdAt: string };

const STAT_KEYS = ['users', 'products', 'pendingRequests', 'activeProjects', 'openTasks', 'projects', 'unreadNotifications', 'myRequests'] as const;

export default function DashboardPage() {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = typeof window !== 'undefined' ? getSession() : null;

  useEffect(() => {
    if (!session) router.replace(`/${locale}/login`);
  }, [session, router, locale]);

  const token = getToken();
  const dashboard = useQuery({
    queryKey: ['dashboard', session?.userId],
    queryFn: () => api<Record<string, string | number>>('/dashboard/mine', { token }),
    enabled: Boolean(session && token),
  });
  const notifications = useQuery({
    queryKey: ['notifications', session?.userId],
    queryFn: () => api<Notification[]>('/notifications/mine', { token }),
    enabled: Boolean(session && token),
  });
  const markRead = useMutation({
    mutationFn: (id: string) => api<void>(`/notifications/${id}/read`, { method: 'POST', token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (!session) return null;
  return (
    <>
      <AppHeader session={session as Session} />
      <main>
        <h1>{t('title')}</h1>
        {dashboard.isPending && <p className="muted">{t('loading')}</p>}
        {dashboard.isError && <div className="alert-error" role="alert">{t('loadFailed')}</div>}
        {dashboard.data && (
          <div className="grid-cards">
            {STAT_KEYS.filter((key) => key in (dashboard.data ?? {})).map((key) => (
              <div className="stat" key={key}>
                <div className="value">{dashboard.data[key]}</div>
                <div className="label">{t(`stats.${key}`)}</div>
              </div>
            ))}
          </div>
        )}
        <div className="card">
          <h2>{t('notifications')}</h2>
          {notifications.isPending && <div className="skeleton" />}
          {notifications.data && notifications.data.length === 0 && <p className="empty">{t('noNotifications')}</p>}
          {notifications.data?.map((n) => (
            <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-3) 0', borderBottom: '1px solid var(--color-border)' }}>
              <span className={n.read ? 'muted' : undefined}>{n.message}</span>
              {!n.read && (
                <button type="button" className="button button-secondary" onClick={() => markRead.mutate(n.id)}>
                  {t('markRead')}
                </button>
              )}
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
