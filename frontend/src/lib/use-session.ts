'use client';

import {useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import {useLocale} from 'next-intl';
import {getSession, getToken, type Session} from '@/lib/auth';

export function useSession(allowedRoles?: Session['role'][]) {
  const router = useRouter();
  const locale = useLocale();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const current = getSession();
    if (!current) {
      router.replace(`/${locale}/login`);
      return;
    }
    if (allowedRoles && !allowedRoles.includes(current.role)) {
      router.replace(`/${locale}/dashboard`);
      return;
    }
    setSession(current);
    setReady(true);
  }, [router, locale, allowedRoles]);

  return { session, token: ready ? getToken() : null, ready };
}
