'use client';

import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {useQuery} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {useSession} from '@/lib/use-session';
import {AppHeader} from '@/components/app-header';
import {CommentsThread} from '@/components/comments-thread';

type ServiceRequest = { id: string; product: string; quantity: number; status: string; createdAt: string };

export default function MyRequestsPage() {
  const t = useTranslations('work');
  const locale = useLocale();
  const { session, token, ready } = useSession();
  const [open, setOpen] = useState<string | null>(null);

  const requests = useQuery({
    queryKey: ['requests', 'mine'],
    queryFn: () => api<ServiceRequest[]>('/requests/mine', { token }),
    enabled: ready && Boolean(token),
  });

  if (!ready || !session) return null;
  return (
    <>
      <AppHeader session={session} />
      <main>
        <div className="page-head">
          <h1>{t('myRequestsTitle')}</h1>
        </div>
        {requests.isPending && <p className="muted">{t('loadingRequests')}</p>}
        {requests.isError && <div className="alert-error" role="alert">{t('requestsFailed')}</div>}
        {requests.data && requests.data.length === 0 && <p className="empty">{t('noRequests')}</p>}
        {requests.data?.map((r) => (
          <div className="card" key={r.id} style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              <div>
                <strong>{r.product}</strong> × {r.quantity}{' '}
                <span className={`badge ${r.status === 'Approved' ? 'badge-success' : r.status === 'Rejected' ? 'badge-danger' : 'badge-warning'}`}>{r.status}</span>
                <div className="muted">{new Date(r.createdAt).toLocaleString(locale)}</div>
              </div>
              <button type="button" className="button button-secondary" onClick={() => setOpen(open === r.id ? null : r.id)}>
                {t('comments')}
              </button>
            </div>
            {open === r.id && <CommentsThread requestId={r.id} token={token} />}
          </div>
        ))}
      </main>
    </>
  );
}
