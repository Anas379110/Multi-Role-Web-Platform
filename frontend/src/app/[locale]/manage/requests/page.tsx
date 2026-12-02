'use client';

import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {useSession} from '@/lib/use-session';
import {AppHeader} from '@/components/app-header';
import {CommentsThread} from '@/components/comments-thread';
import {productLabel, statusLabel} from '@/lib/labels';

type ServiceRequest = { id: string; customerId: string; customerName: string; product: string; quantity: number; status: string; createdAt: string };

export default function ManageRequestsPage() {
  const t = useTranslations('work');
  const locale = useLocale();
  const { session, token, ready } = useSession(['Manager', 'Admin']);
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);

  const requests = useQuery({
    queryKey: ['requests', 'all'],
    queryFn: () => api<ServiceRequest[]>('/requests', { token }),
    enabled: ready && Boolean(token),
  });
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      api(`/requests/${id}/decision`, { method: 'POST', body: { approve, note: notes[id] ?? '' }, token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['requests'] }),
  });

  if (!ready || !session) return null;
  return (
    <>
      <AppHeader session={session} />
      <main>
        <div className="page-head">
          <h1>{t('manageRequestsTitle')}</h1>
        </div>
        {decide.isError && <div className="alert-error" role="alert">{t('decisionFailed')}</div>}
        {requests.isPending && <p className="loading-line">{t('loadingRequests')}</p>}
        {requests.isError && <div className="alert-error" role="alert">{t('requestsFailed')}</div>}
        {requests.data && requests.data.length === 0 && <p className="empty">{t('noIncoming')}</p>}
        {requests.data?.map((r) => (
          <div className="card" key={r.id} style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              <div>
                <strong>{productLabel(r.product, t)}</strong> × {r.quantity}{' '}
                <span className={`badge ${r.status === 'Approved' ? 'badge-success' : r.status === 'Rejected' ? 'badge-danger' : 'badge-warning'}`}>{statusLabel(r.status, t)}</span>
                <div className="muted">{t('customer')}: <bdi>{r.customerName || r.customerId.slice(0, 8)}</bdi> · <bdi>{new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'}).format(new Date(r.createdAt))}</bdi></div>
              </div>
              <button type="button" className="button button-secondary" onClick={() => setOpen(open === r.id ? null : r.id)}>
                {t('comments')}
              </button>
            </div>
            {r.status === 'Pending' && (
              <form
                onSubmit={(e) => e.preventDefault()}
                style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)', flexWrap: 'wrap' }}
              >
                <input
                  aria-label={t('notePlaceholder')}
                  placeholder={t('notePlaceholder')}
                  value={notes[r.id] ?? ''}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                  style={{ flex: 1, minWidth: '12rem', minHeight: '2.75rem', padding: '0 var(--space-3)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', font: 'inherit' }}
                />
                <button type="button" className="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, approve: true })}>{t('approve')}</button>
                <button type="button" className="button button-secondary" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, approve: false })}>{t('reject')}</button>
              </form>
            )}
            {open === r.id && <CommentsThread requestId={r.id} token={token} />}
          </div>
        ))}
      </main>
    </>
  );
}
