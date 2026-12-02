'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {useSession} from '@/lib/use-session';
import {AppHeader} from '@/components/app-header';
import {statusLabel} from '@/lib/labels';

type Project = { id: string; name: string; description: string; status: string; progress: number };
type Employee = { id: string; name: string };

export default function ProjectsPage() {
  const t = useTranslations('work');
  const { session, token, ready } = useSession(['Manager', 'Admin']);
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [assign, setAssign] = useState<Record<string, { employeeId: string; roleOnProject: string }>>({});
  const [taskDraft, setTaskDraft] = useState<Record<string, { title: string; assigneeId: string }>>({});
  const [error, setError] = useState<string | null>(null);

  const projects = useQuery({
    queryKey: ['projects'],
    queryFn: () => api<Project[]>('/projects', { token }),
    enabled: ready && Boolean(token),
  });
  const employees = useQuery({
    queryKey: ['employees'],
    queryFn: () => api<Employee[]>('/users/employees', { token }),
    enabled: ready && Boolean(token),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const onError = (message: string) => setError(message);

  const createProject = useMutation({
    mutationFn: () => api('/projects', { method: 'POST', body: { name, description }, token }),
    onSuccess: () => { setName(''); setDescription(''); invalidate(); },
    onError: () => onError(t('createFailed')),
  });
  const updateProject = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      api(`/projects/${id}`, { method: 'PATCH', body, token }),
    onSuccess: invalidate,
    onError: () => onError(t('updateFailed')),
  });
  const assignEmployee = useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api(`/projects/${id}/assign`, { method: 'POST', body: assign[id], token }),
    onSuccess: invalidate,
    onError: () => onError(t('assignFailed')),
  });
  const addTask = useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api(`/projects/${id}/tasks`, { method: 'POST', body: { title: taskDraft[id]?.title, assigneeId: taskDraft[id]?.assigneeId, dueDate: null }, token }),
    onSuccess: invalidate,
    onError: () => onError(t('taskFailed')),
  });

  function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    createProject.mutate();
  }

  if (!ready || !session) return null;
  return (
    <>
      <AppHeader session={session} />
      <main>
        <div className="page-head">
          <h1>{t('projectsTitle')}</h1>
        </div>
        <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
          <h2>{t('newProject')}</h2>
          {error && <div className="alert-error" role="alert">{error}</div>}
          <form onSubmit={onCreate}>
            <div className="field">
              <label htmlFor="p-name">{t('projectName')}</label>
              <input id="p-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="p-desc">{t('projectDescription')}</label>
              <input id="p-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <button type="submit" className="button" disabled={createProject.isPending}>{t('create')}</button>
          </form>
        </div>
        {projects.isPending && <p className="loading-line">{t('loadingProjects')}</p>}
        {projects.isError && <div className="alert-error" role="alert">{t('projectsFailed')}</div>}
        {projects.data && projects.data.length === 0 && <p className="empty">{t('noProjects')}</p>}
        {projects.data?.map((p) => (
          <div className="card" key={p.id} style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
              <div>
                <h2>{p.name}</h2>
                {p.description && <p className="muted">{p.description}</p>}
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="muted" htmlFor={`prog-${p.id}`}>{t('progress')}</label>
                <input
                  id={`prog-${p.id}`} type="number" min={0} max={100} defaultValue={p.progress}
                  style={{ width: '5rem', minHeight: '2.75rem', padding: '0 var(--space-2)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', font: 'inherit' }}
                  onBlur={(e) => Number(e.target.value) !== p.progress && updateProject.mutate({ id: p.id, body: { progress: Number(e.target.value) } })}
                />
                <select
                  className="styled"
                  aria-label={t('status')} value={p.status}
                  onChange={(e) => updateProject.mutate({ id: p.id, body: { status: e.target.value } })}
                >
                  {['Active', 'OnHold', 'Completed'].map((s) => <option key={s} value={s}>{statusLabel(s, t)}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)', flexWrap: 'wrap' }}>
              <select
                className="styled"
                aria-label={t('assignee')} value={assign[p.id]?.employeeId ?? ''}
                onChange={(e) => setAssign({ ...assign, [p.id]: { employeeId: e.target.value, roleOnProject: assign[p.id]?.roleOnProject ?? '' } })}
              >
                <option value="" disabled>{t('assignee')}</option>
                {employees.data?.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
              </select>
              <input
                aria-label={t('roleOnProject')} placeholder={t('roleOnProject')}
                value={assign[p.id]?.roleOnProject ?? ''}
                onChange={(e) => setAssign({ ...assign, [p.id]: { employeeId: assign[p.id]?.employeeId ?? '', roleOnProject: e.target.value } })}
                style={{ minHeight: '2.75rem', padding: '0 var(--space-3)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', font: 'inherit' }}
              />
              <button type="button" className="button button-secondary" disabled={assignEmployee.isPending || !assign[p.id]?.employeeId} onClick={() => assignEmployee.mutate({ id: p.id })}>{t('assign')}</button>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)', flexWrap: 'wrap' }}>
              <input
                aria-label={t('taskTitle')} placeholder={t('taskTitle')}
                value={taskDraft[p.id]?.title ?? ''}
                onChange={(e) => setTaskDraft({ ...taskDraft, [p.id]: { title: e.target.value, assigneeId: taskDraft[p.id]?.assigneeId ?? '' } })}
                style={{ flex: 1, minWidth: '10rem', minHeight: '2.75rem', padding: '0 var(--space-3)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', font: 'inherit' }}
              />
              <select
                className="styled"
                aria-label={t('assignee')} value={taskDraft[p.id]?.assigneeId ?? ''}
                onChange={(e) => setTaskDraft({ ...taskDraft, [p.id]: { title: taskDraft[p.id]?.title ?? '', assigneeId: e.target.value } })}
              >
                <option value="" disabled>{t('assignee')}</option>
                {employees.data?.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
              </select>
              <button type="button" className="button button-secondary" disabled={addTask.isPending || !taskDraft[p.id]?.title || !taskDraft[p.id]?.assigneeId} onClick={() => addTask.mutate({ id: p.id })}>{t('addTask')}</button>
            </div>
          </div>
        ))}
      </main>
    </>
  );
}
