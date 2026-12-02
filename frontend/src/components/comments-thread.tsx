'use client';

import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {api} from '@/lib/api';

type Comment = { id: string; author: string; body: string; createdAt: string };

export function CommentsThread({ requestId, token }: { requestId: string; token: string | null }) {
  const t = useTranslations('work');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');

  const comments = useQuery({
    queryKey: ['comments', requestId],
    queryFn: () => api<Comment[]>(`/requests/${requestId}/comments`, { token }),
    enabled: Boolean(token),
  });
  const addComment = useMutation({
    mutationFn: () => api<Comment>(`/requests/${requestId}/comments`, { method: 'POST', body: { body }, token }),
    onSuccess: () => {
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['comments', requestId] });
    },
  });

  return (
    <div>
      {comments.isPending && <div className="skeleton" />}
      {comments.data && comments.data.length === 0 && <p className="empty">{t('noComments')}</p>}
      {comments.data?.map((c) => (
        <p key={c.id}>
          <strong>{c.author}</strong> <span className="muted">{new Date(c.createdAt).toLocaleString(locale)}</span><br />
          {c.body}
        </p>
      ))}
      {addComment.isError && <div className="alert-error" role="alert">{t('commentFailed')}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) addComment.mutate();
        }}
        style={{ display: 'flex', gap: 'var(--space-2)' }}
      >
        <input
          aria-label={t('commentPlaceholder')}
          placeholder={t('commentPlaceholder')}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          style={{ flex: 1, minHeight: '2.75rem', padding: '0 var(--space-3)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', font: 'inherit' }}
        />
        <button type="submit" className="button" disabled={addComment.isPending || !body.trim()}>{t('send')}</button>
      </form>
    </div>
  );
}
