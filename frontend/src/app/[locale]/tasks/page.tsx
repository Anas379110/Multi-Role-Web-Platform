'use client';

import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {useSession} from '@/lib/use-session';
import {AppHeader} from '@/components/app-header';
import {statusLabel} from '@/lib/labels';

type Task = { id: string; projectId: string; title: string; status: string; dueDate: string | null };
const STATUSES = ['Todo', 'InProgress', 'Done'];

export default function TasksPage() {
  const t = useTranslations('work');
  const locale = useLocale();
  const { session, token, ready } = useSession();
  const queryClient = useQueryClient();

  const tasks = useQuery({
    queryKey: ['tasks', 'mine'],
    queryFn: () => api<Task[]>('/tasks/mine', { token }),
    enabled: ready && Boolean(token),
  });
  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api(`/tasks/${id}/status`, { method: 'PATCH', body: { status }, token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  if (!ready || !session) return null;
  return (
    <>
      <AppHeader session={session} />
      <main>
        <div className="page-head">
          <h1>{t('tasksTitle')}</h1>
        </div>
        {updateStatus.isError && <div className="alert-error" role="alert">{t('statusUpdateFailed')}</div>}
        {tasks.isPending && <p className="loading-line">{t('loadingTasks')}</p>}
        {tasks.isError && <div className="alert-error" role="alert">{t('tasksFailed')}</div>}
        {tasks.data && tasks.data.length === 0 && <p className="empty">{t('noTasks')}</p>}
        {tasks.data && tasks.data.length > 0 && (
          <table className="table">
            <thead>
              <tr><th>{t('task')}</th><th>{t('due')}</th><th>{t('status')}</th></tr>
            </thead>
            <tbody>
              {tasks.data.map((task) => (
                <tr key={task.id}>
                  <td>{task.title}</td>
                  <td>{task.dueDate ? new Date(task.dueDate).toLocaleDateString(locale) : '—'}</td>
                  <td>
                    <select
                      className="styled"
                      aria-label={t('status')}
                      value={task.status}
                      onChange={(e) => updateStatus.mutate({ id: task.id, status: e.target.value })}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, t)}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </>
  );
}
