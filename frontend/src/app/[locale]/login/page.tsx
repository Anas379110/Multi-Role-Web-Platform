'use client';

import {useState, type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale, useTranslations} from 'next-intl';
import {useMutation} from '@tanstack/react-query';
import {api} from '@/lib/api';
import {setToken} from '@/lib/auth';

type AuthResponse = { token: string };

export default function LoginPage() {
  const t = useTranslations('login');
  const tHome = useTranslations('home');
  const locale = useLocale();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const login = useMutation({
    mutationFn: () => api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
    onSuccess: (data) => {
      setToken(data.token);
      router.push(`/${locale}/dashboard`);
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <div className="auth-layout">
      <div className="card auth-card">
        <span className="brand-mark" aria-hidden="true">م</span>
        <h1>{t('title')}</h1>
        <p className="auth-sub">{tHome('subtitle')}</p>
        {login.isError && <div className="alert-error" role="alert">{t('failed')}</div>}
        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="email">{t('email')}</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="password">{t('password')}</label>
            <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="button" disabled={login.isPending}>
            {login.isPending ? t('submitting') : t('submit')}
          </button>
        </form>
      </div>
    </div>
  );
}
