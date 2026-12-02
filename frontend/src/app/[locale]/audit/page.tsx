'use client';

import {useLocale, useTranslations} from 'next-intl';
import {useQuery} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {useSession} from '@/lib/use-session';
import {AppHeader} from '@/components/app-header';

type AuditRow = { action: string; entityType: string; entityId: string; detail: string; createdAt: string };

export default function AuditPage() {
  const t = useTranslations('work');
  const locale = useLocale();
  const { session, token, ready } = useSession(['Admin']);

  const audit = useQuery({
    queryKey: ['audit'],
    queryFn: () => api<AuditRow[]>('/audit', { token }),
    enabled: ready && Boolean(token),
  });

  if (!ready || !session) return null;
  return (
    <>
      <AppHeader session={session} />
      <main>
        <div className="page-head">
          <h1>{t('auditTitle')}</h1>
        </div>
        {audit.isPending && <p className="loading-line">{t('loadingAudit')}</p>}
        {audit.isError && <div className="alert-error" role="alert">{t('auditFailed')}</div>}
        {audit.data && audit.data.length === 0 && <p className="empty">{t('noAudit')}</p>}
        {audit.data && audit.data.length > 0 && (
          <table className="table">
            <thead>
              <tr><th>{t('time')}</th><th>{t('action')}</th><th>{t('entity')}</th><th>{t('detail')}</th></tr>
            </thead>
            <tbody>
              {audit.data.map((row, i) => (
                <tr key={i}>
                  <td>{new Date(row.createdAt).toLocaleString(locale)}</td>
                  <td>{row.action}</td>
                  <td>{row.entityType} · {row.entityId.slice(0, 8)}</td>
                  <td className="muted">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </>
  );
}
