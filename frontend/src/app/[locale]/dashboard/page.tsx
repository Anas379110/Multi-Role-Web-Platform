'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {getSession, getToken, type Session} from '@/lib/auth';
import {AppHeader} from '@/components/app-header';
import {notificationLabel} from '@/lib/labels';

type Notification = { id: string; type: string; message: string; read: boolean; createdAt: string };

const STAT_KEYS = ['users', 'products', 'pendingRequests', 'activeProjects', 'openTasks', 'projects', 'unreadNotifications', 'myRequests'] as const;

const STAT_PATHS: Record<string, string> = {
  users: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',
  products: 'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12',
  pendingRequests: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z',
  activeProjects: 'M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z',
  openTasks: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  projects: 'M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z',
  unreadNotifications: 'M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0',
  myRequests: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
};

function StatIcon({name}: {name: string}) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={STAT_PATHS[name] ?? STAT_PATHS.projects} />
    </svg>
  );
}

export default function DashboardPage() {
  const t = useTranslations('dashboard');
  const tRoot = useTranslations();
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
        <div className="page-head">
          <h1>{t('title')}</h1>
        </div>
        {dashboard.isPending && <p className="loading-line">{t('loading')}</p>}
        {dashboard.isError && <div className="alert-error" role="alert">{t('loadFailed')}</div>}
        {dashboard.data && (
          <div className="grid-cards">
            {STAT_KEYS.filter((key) => key in (dashboard.data ?? {})).map((key) => (
              <div className="stat" key={key}>
                <span className="stat-icon" aria-hidden="true"><StatIcon name={key} /></span>
                <span>
                  <span className="value" style={{display: 'block'}}>{dashboard.data[key]}</span>
                  <span className="label">{t(`stats.${key}`)}</span>
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="card">
          <h2>{t('notifications')}</h2>
          {notifications.isPending && <div className="skeleton" />}
          {notifications.data && notifications.data.length === 0 && <p className="empty">{t('noNotifications')}</p>}
          <div className="list-rows">
            {notifications.data?.map((n) => (
              <div className="list-row" key={n.id}>
                <span className={n.read ? 'muted' : undefined}>{notificationLabel(n.message, tRoot, locale)}</span>
                {!n.read && (
                  <button type="button" className="button button-secondary button-sm" onClick={() => markRead.mutate(n.id)}>
                    {t('markRead')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
